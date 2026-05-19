import crypto from "crypto";
import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda"
import { PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb"
import bcrypt from "bcryptjs"
import { v4 as uuidv4 } from "uuid"
import { dynamo } from "../lib/dynamodb";
import { badRequest, ok } from "../lib/response";
import { User } from "../types/user";

const webCrypto = crypto.webcrypto as any;
if (!global.crypto) { 
    (global as any).crypto = webCrypto; 
}

const USERS_TABLE = process.env.USERS_TABLE || "taller-users-local-users";

export async function register(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    try {
        const body = JSON.parse(event.body ?? "{}");
        const { email, password, name, role = "buyer" } = body;

        if (!email || !password || !name) {
            return badRequest("El email, password y name son requeridos para el registro.")
        }

        const existing = await dynamo.send(
            new QueryCommand({
                TableName: USERS_TABLE,
                IndexName: "EmailIndex",
                KeyConditionExpression: "email = :email",
                ExpressionAttributeValues: { ":email": email }
            })
        )

        if (existing.Items && existing.Items.length > 0) {
            return badRequest("Email ya se encontraba registrado");
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const now = new Date().toISOString();

        const user: User = {
            userId: uuidv4(),
            email,
            password: hashedPassword,
            name,
            role,
            createdAt: now, 
            updatedAt: now
        }

        await dynamo.send(new PutCommand({
            TableName: USERS_TABLE, 
            Item: user
        }));

        const { password: _, ...userPublic } = user;

        return {
            statusCode: 201,
            headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
            body: JSON.stringify({
                message: "Usuario registrado con éxito",
                user: userPublic
            })
        };

    } catch (error: any) { 
        console.error("Error en register:", error);
        return {
            statusCode: 400,
            headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
            body: JSON.stringify({ error: "Error interno: " + error.message })
        };
    }
}