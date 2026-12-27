import { createHash } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { WaiverRecord } from "../../src/lib/beta/engine";

// The record of every waiver run, written the moment the waivers close and before anything is settled:
// every manager's claims in his own order, the rolling list and everyone's FAAB (src/lib/beta/engine.ts,
// waiverRecord). It goes to a bucket with S3 Object Lock in compliance mode (infra/waiver-record.tf), so
// nobody, the commissioner and the AWS account's owner included, can change or delete it for a year.
// Its SHA-256 goes in the league's public log, so anyone can check a copy of the file against it. If it
// can't be written the waivers are held, and the log line says "tick failed", which sets off the tick's
// alarm (infra/alerts.tf).

/** Where it was written and the file's SHA-256, or null if it couldn't be. */
export type Sealed = { key: string; sha256: string } | null;
export type Sealer = (key: string, body: string) => Promise<Sealed>;

const sha256 = (body: string) => createHash("sha256").update(body).digest("hex");

let s3: S3Client | null = null;

/** Writes the file once. If it's already there (two requests at the same minute), that one stands. */
const s3Sealer =
  (bucket: string): Sealer =>
  async (key, body) => {
    s3 ??= new S3Client({});
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: "application/json",
          // Never over another one: S3 refuses with 412 if the key exists.
          IfNoneMatch: "*",
          ChecksumAlgorithm: "SHA256",
        }),
      );
      return { key, sha256: sha256(body) };
    } catch (e) {
      const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status !== 412 && status !== 409) {
        console.error("tick failed: waivers held, their record couldn't be written", key, e);
        return null;
      }
      try {
        const got = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return { key, sha256: sha256(await got.Body!.transformToString()) };
      } catch (err) {
        console.error("tick failed: waivers held, their record exists but can't be read", key, err);
        return null;
      }
    }
  };

let override: Sealer | null | undefined;
/** For tests: where records go instead of S3. */
export function setWaiverSealer(s: Sealer | null | undefined) {
  override = s;
}

/**
 * Writes the record for a run that's due. Returns where and its hash; null means it couldn't be written,
 * and the run has to wait. Off AWS (tests, a local server) with no bucket, records aren't kept.
 */
export async function sealWaivers(record: WaiverRecord): Promise<Sealed | "off"> {
  const body = JSON.stringify(record, null, 2) + "\n";
  const key = `${record.league}/${record.season}/week-${record.week}/${record.closed.replace(/[:.]/g, "-")}.json`;
  if (override !== undefined) return override ? override(key, body) : "off";
  const bucket = process.env.WAIVER_RECORD_BUCKET;
  if (bucket) return s3Sealer(bucket)(key, body);
  // On AWS without a bucket set up, waivers don't run: there would be nothing to check them against.
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
    console.error("tick failed: waivers held, WAIVER_RECORD_BUCKET isn't set");
    return null;
  }
  return "off";
}
