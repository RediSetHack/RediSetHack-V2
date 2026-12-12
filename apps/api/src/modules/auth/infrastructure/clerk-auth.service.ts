import { Inject, Injectable, Logger } from "@nestjs/common";
import { createClerkClient, type ClerkClient } from "@clerk/backend";
import type { IncomingMessage } from "node:http";
import type { ConfigService } from "@nestjs/config";

import { roleFromPublicMetadata } from "../domain/role.js";
import { ClerkAuthPort, type ClerkAuthenticatedUser } from "../domain/ports/clerk-auth.port.js";

export const CLERK_CLIENT = Symbol("CLERK_CLIENT");

export type ClerkRequestClient = Pick<ClerkClient, "authenticateRequest"> & {
  users?: Pick<ClerkClient["users"], "getUser">;
};

type ClerkClientFactory = (config: ConfigService) => ClerkRequestClient;

export const clerkClientFactory: ClerkClientFactory = (config) =>
  createClerkClient({
    secretKey: config.get<string>("CLERK_SECRET_KEY"),
    publishableKey: config.get<string>("CLERK_PUBLISHABLE_KEY"),
  });

type Claims = { [key: string]: unknown } | null | undefined;

function readRole(claims: Claims): ClerkAuthenticatedUser["role"] {
  return roleFromPublicMetadata(claims?.["publicMetadata"]);
}

function readString(claims: Claims, key: string): string | null {
  const value = claims?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function formatDisplayName(name: string | null, lastName: string | null): string | null {
  if (lastName) {
    return name ? `${name} ${lastName}` : lastName;
  }
  return name;
}

function toClerkAuthenticatedUser(
  userId: string,
  claims: Claims,
): ClerkAuthenticatedUser {
  const email =
    readString(claims, "email") ??
    readString(claims, "primary_email_address") ??
    readString(claims, "email_address");
  const name =
    readString(claims, "name") ??
    readString(claims, "full_name") ??
    readString(claims, "firstName") ??
    readString(claims, "first_name");
  const lastName = readString(claims, "lastName") ?? readString(claims, "last_name");
  return {
    id: userId,
    email,
    name: formatDisplayName(name, lastName),
    role: readRole(claims),
  };
}

@Injectable()
export class ClerkAuthService implements ClerkAuthPort {
  private readonly logger = new Logger(ClerkAuthService.name);

  constructor(@Inject(CLERK_CLIENT) private readonly clerk: ClerkRequestClient) {}

  async authenticate(request: IncomingMessage): Promise<ClerkAuthenticatedUser | null> {
    const webRequest = this.toWebRequest(request);
    const requestState = await this.clerk.authenticateRequest(webRequest, {
      acceptsToken: "session_token",
    });
    if (requestState.status !== "signed-in") {
      return null;
    }
    const auth = await requestState.toAuth();
    if (!auth.userId) {
      this.logger.warn("Signed-in request state returned no userId");
      return null;
    }
    let authenticatedUser = toClerkAuthenticatedUser(auth.userId, auth.sessionClaims);

    // Clerk only puts `publicMetadata` in the session token when the token is
    // customized to include it; without the claim the role must come from Clerk.
    const missingEmail = !authenticatedUser.email;
    const missingRole = !auth.sessionClaims || !("publicMetadata" in auth.sessionClaims);
    if ((missingEmail || missingRole) && this.clerk.users?.getUser) {
      try {
        const user = await this.clerk.users.getUser(auth.userId);
        if (missingRole) {
          authenticatedUser = { ...authenticatedUser, role: roleFromPublicMetadata(user.publicMetadata) };
        }
        if (missingEmail) {
          const addresses = (user.emailAddresses ?? []).filter(
            (address) => address.verification?.status === "verified",
          );
          const primary =
            addresses.find((e) => e.id === user.primaryEmailAddressId) ?? addresses[0];
          const email = primary?.emailAddress ?? null;
          const name =
            authenticatedUser.name ??
            (user.firstName
              ? formatDisplayName(user.firstName, user.lastName ?? null)
              : null);
          authenticatedUser = {
            ...authenticatedUser,
            email,
            name,
          };
        }
      } catch (error) {
        this.logger.warn(`Could not fetch user details from Clerk for ${auth.userId}: ${error}`);
      }
    }

    return authenticatedUser;
  }

  private toWebRequest(request: IncomingMessage): Request {
    const protocol = firstHeader(request, "x-forwarded-proto") ?? "http";
    const host = firstHeader(request, "x-forwarded-host") ?? request.headers.host ?? "localhost";
    const url = `${protocol}://${host}${request.url ?? "/"}`;
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.append(key, value);
      }
    }
    return new Request(url, { method: request.method, headers });
  }
}

function firstHeader(request: IncomingMessage, key: string): string | undefined {
  const value = request.headers[key];
  if (Array.isArray(value)) return value[0];
  return value;
}
