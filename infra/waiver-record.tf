# The waiver record (lambda/auth/waiver-record.ts): when waivers close, before anything is settled, every
# manager's claims in his own order, the rolling list and each team's FAAB are written here as one JSON file
# per run, for the beta and Second Season. If it can't be written, the waivers wait.
#
# S3 Object Lock in compliance mode: for a year after it's written, nobody can change or delete a file,
# not the commissioner, not the AWS account's root user, and not this Terraform. The year can't be
# shortened for a file once it's written. Each file's SHA-256 also goes in the league's public log.
#
# A new bucket can't be made by the deploy's Terraform role (infra/github-terraform.tf), so this was
# first applied by hand: terraform apply -target=aws_s3_bucket.waiver_record (and the resources below).

locals {
  waiver_record_bucket = "fantasy-football-waiver-records-${local.account_id}"
}

resource "aws_s3_bucket" "waiver_record" {
  bucket              = local.waiver_record_bucket
  object_lock_enabled = true

  # Locked files can't be deleted anyway; this keeps a destroy from trying.
  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_versioning" "waiver_record" {
  bucket = aws_s3_bucket.waiver_record.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_object_lock_configuration" "waiver_record" {
  bucket = aws_s3_bucket.waiver_record.id
  rule {
    default_retention {
      mode = "COMPLIANCE"
      days = 365
    }
  }
  depends_on = [aws_s3_bucket_versioning.waiver_record]
}

resource "aws_s3_bucket_public_access_block" "waiver_record" {
  bucket                  = aws_s3_bucket.waiver_record.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Not even a delete marker over a record (the locked version would survive one, but hidden).
data "aws_iam_policy_document" "waiver_record" {
  statement {
    sid       = "NoDeletes"
    effect    = "Deny"
    actions   = ["s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = ["${aws_s3_bucket.waiver_record.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
  }
  statement {
    sid       = "TlsOnly"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [aws_s3_bucket.waiver_record.arn, "${aws_s3_bucket.waiver_record.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "waiver_record" {
  bucket     = aws_s3_bucket.waiver_record.id
  policy     = data.aws_iam_policy_document.waiver_record.json
  depends_on = [aws_s3_bucket_public_access_block.waiver_record]
}
