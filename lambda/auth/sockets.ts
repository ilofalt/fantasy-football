import { GetCommand, UpdateCommand, type DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { Socket } from "./core";
import type { SocketStore } from "./beta-push";

// The open pages (BETA#SOCKETS in the auth table), read by the auth function's store and by the
// scoreboard Lambda, which sends live scores to them and has nothing else of the table.

export const SOCKETS = { pk: "BETA#SOCKETS" };

export function socketStore(table: string, client: DynamoDBDocumentClient): SocketStore {
  return {
    async getSockets() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: SOCKETS }));
      const map = (Item?.sockets ?? {}) as Record<string, { manager: string; at: number }>;
      return {
        sockets: Object.entries(map).map(([id, s]): Socket => ({ id, manager: s.manager, at: s.at })),
        seen: (Item?.seen ?? {}) as Record<string, string>,
      };
    },

    async removeSocket(id) {
      try {
        await client.send(
          new UpdateCommand({
            TableName: table,
            Key: SOCKETS,
            UpdateExpression: "REMOVE sockets.#id",
            ConditionExpression: "attribute_exists(sockets)",
            ExpressionAttributeNames: { "#id": id },
          }),
        );
      } catch (err) {
        // No sockets map yet: nothing to remove.
        if ((err as { name?: string }).name !== "ConditionalCheckFailedException") throw err;
      }
    },
  };
}
