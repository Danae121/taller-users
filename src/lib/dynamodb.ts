import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const isLocal = process.env.STAGE === "local";

const client = new DynamoDBClient({
  region: "us-east-1",
  endpoint: isLocal ? "http://host.docker.internal:4566" : undefined, 
  credentials: {
    accessKeyId: "test",
    secretAccessKey: "test",
  },
});

export const dynamo = DynamoDBDocumentClient.from(client);