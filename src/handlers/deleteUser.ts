import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { badRequest, internalError, ok, unauthorized, notFound } from "../lib/response"; 
import { GetCommand, PutCommand, QueryCommand, UpdateCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb"; 
import { dynamo } from "../lib/dynamodb";

const USERS_TABLE = process.env.USERS_TABLE;

export async function deleteUser(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    try {
        const userId = event.pathParameters?.id;
        if (!userId) {
            return notFound("Usuario no encontrado.");
        }

        const callerId = event.requestContext.authorizer?.userId;

        if (callerId !== userId) {
            return badRequest("Solo puedes actualizar a tu propio usuario");
        }

        const existing = await dynamo.send(
            new GetCommand({ TableName: USERS_TABLE, Key: { userId } })
        );

        if (!existing.Item) {
            return notFound("El usuario no fue encontrado");
        }

        await dynamo.send(
            new DeleteCommand({
                TableName: USERS_TABLE,
                Key: { userId }
            })
        );

        return ok({ message: "Usuario borrado exitosamente" });

    } catch (error) {
        console.error("Error en getUser: ", error);
        return internalError();
    }
}