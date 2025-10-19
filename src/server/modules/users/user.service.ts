import type { Company, MemberProfile } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";
import { isEmailConfigured } from "@/server/modules/email/email.service";

// ============================================
// TYPES
// ============================================

export interface UserProfile {
    id: string;
    email: string;
    name: string;
    role: string;
    createdAt: Date;
    memberProfile: MemberProfile | null;
    company: Pick<Company, "id" | "name" | "referralBonus" | "bonusCurrency" | "bonusWaitDays"> | null;
    /** False while an administrator still has to let them in */
    approved: boolean;
    emailVerified: boolean;
    /** Whether a confirmation email can be sent */
    canVerifyEmail: boolean;
}

// ============================================
// USER SERVICE FUNCTIONS
// ============================================

/**
 * Get user by ID
 */
export async function getUserById(userId: string): Promise<UserProfile | null> {
    if (!userId) {
        throw new Error("User ID is required");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            createdAt: true,
            memberProfile: true,
            approvedAt: true,
            emailVerifiedAt: true,
            company: { select: { id: true, name: true, referralBonus: true, bonusCurrency: true, bonusWaitDays: true } },
        },
    });

    if (!user) return null;
    const { approvedAt, emailVerifiedAt, ...details } = user;
    return {
        ...details,
        approved: user.role === "ADMIN" || (user.company !== null && approvedAt !== null),
        emailVerified: emailVerifiedAt !== null,
        canVerifyEmail: isEmailConfigured(),
    };
}

/**
 * Get complete user profile with relations
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
    return getUserById(userId);
}
