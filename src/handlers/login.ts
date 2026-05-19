import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { badRequest, unauthorized } from "../lib/response"; 
import { ScanCommand, PutCommand } from "@aws-sdk/lib-dynamodb"; 
import { dynamo } from "../lib/dynamodb";
import { generateAccessToken, generateRefreshToken } from "../lib/jwt";
import bcrypt from "bcryptjs"; 

const USERS_TABLE = process.env.USERS_TABLE || "taller-users-local-users";
const REFRESH_TOKENS_TABLE = process.env.REFRESH_TOKENS_TABLE || "taller-users-local-refresh-tokens";

export async function login(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    try {
        const body = JSON.parse(event.body ?? "{}");
        const { email, password } = body;

        if (!email || !password) {
            return badRequest("Email y password son requeridos");
        }

        const result = await dynamo.send(
            new ScanCommand({
                TableName: USERS_TABLE,
                FilterExpression: "email = :email",
                ExpressionAttributeValues: { ":email": email }
            })
        );

        const user = result.Items?.[0];

        if (!user) {
            return {
                statusCode: 401,
                headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
                body: JSON.stringify({ error: `Usuario no encontrado. Tabla: ${USERS_TABLE}` })
            };
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return {
                statusCode: 401,
                headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
                body: JSON.stringify({ error: "Contraseña incorrecta." })
            };
        }

        const payload = { userId: user.userId, email: user.email, role: user.role };
        const accessToken = generateAccessToken(payload);
        const refreshToken = generateRefreshToken(payload);

        const expiresAt = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
        
        try {
            await dynamo.send(
                new PutCommand({
                    TableName: REFRESH_TOKENS_TABLE,
                    Item: { 
                        token: refreshToken, 
                        userId: user.userId, 
                        expiresAt 
                    }
                })
            );
        } catch (dbError: any) {
            console.error("Error guardando token, pero continuamos:", dbError);
        }

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Credentials": true
            },
            body: JSON.stringify({
                message: "¡Login exitoso!",
                accessToken: accessToken,
                refreshToken: refreshToken,
                user: {
                    userId: user.userId,
                    email: user.email,
                    role: user.role
                }
            })
        };

    } catch (error: any) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
            body: JSON.stringify({ error: "Cayó en el catch general", mensaje: error.message })
        }; 
    }
}