import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "ARTIST" | "PRODUCER" | "ADMIN";
      username: string;
      onboardingComplete: boolean;
      displayName?: string | null;
      profileImage?: string | null;
      producerStatus?: "APPLIED" | "APPROVED" | "SUSPENDED" | null;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "ARTIST" | "PRODUCER" | "ADMIN";
    username: string;
    onboardingComplete: boolean;
    displayName?: string | null;
    profileImage?: string | null;
    producerStatus?: "APPLIED" | "APPROVED" | "SUSPENDED" | null;
  }
}
