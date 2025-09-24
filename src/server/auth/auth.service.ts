import type { MemberProfile } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";
import { findCompanyForEmail, requestAccess } from "@/server/modules/companies/membership.service";
import {
    generateToken,
    hashPassword,
    isOutdatedHash,
    isValidEmail,
    isValidPassword,
    verifyPassword,
} from "./session";

// ============================================
// TYPES
// ============================================

export interface LoginResponse {
    user: {
        id: string;
        email: string;
        name: string;
        role: string;
        memberProfile: Pick<MemberProfile, "id" | "experienceLevel" | "skills" | "domains" | "isOpenToRefer"> | null;
    };
    token: string;
}

export interface SignupResponse {
    message: string;
    user: {
        id: string;
        name: string;
        email: string;
        role: string;
    };
    token: string;
}

// ============================================
// AUTH SERVICE FUNCTIONS
// ============================================

/**
 * Login a user with email and password
 */
export async function loginUser(
    email: string,
    password: string
): Promise<LoginResponse> {
    // Validate required fields
    if (!email || !password) {
        throw new Error("Email and password are required");
    }

    // Validate email format
    if (!isValidEmail(email)) {
        throw new Error("Invalid email format");
    }

    // Find user by email
    const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        include: {
            memberProfile: {
                select: {
                    id: true,
                    skills: true,
                    domains: true,
                    experienceLevel: true,
                    isOpenToRefer: true,
                },
            },
        },
    });

    // User not found - use generic error message for security
    if (!user) {
        throw new Error("Invalid email or password");
    }

    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
        throw new Error("Invalid email or password");
    }

    if (!user.isActive) {
        throw new Error("This account has been deactivated");
    }

    await prisma.user.update({
        where: { id: user.id },
        data: {
            lastLoginAt: new Date(),
            // Replace a hash made with older, weaker settings
            ...(isOutdatedHash(user.password) && password.length >= 8 && { password: await hashPassword(password) }),
        },
    });
    await prisma.event.create({ data: { type: "LOGIN", userId: user.id } });

    // Generate auth token
    const token = await generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
    });

    // Return user details and token
    return {
        user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            memberProfile: user.memberProfile,
        },
        token,
    };
}

/**
 * Sign up a new user
 * @param role - Optional role (MEMBER or RECRUITER). ADMIN cannot be self-assigned.
 */
export async function signupUser(
    name: string,
    email: string,
    password: string,
    role?: "MEMBER" | "RECRUITER"
): Promise<SignupResponse> {
    // Validate required fields
    if (!name || !email || !password) {
        throw new Error("All fields are required");
    }

    if (!isValidEmail(email)) {
        throw new Error("Invalid email format");
    }

    const passwordCheck = isValidPassword(password);
    if (!passwordCheck.valid) {
        throw new Error(passwordCheck.errors[0]);
    }

    // Validate role - only MEMBER and RECRUITER allowed via signup
    const validRole = role === "RECRUITER" ? "RECRUITER" : "MEMBER";

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    if (existingUser) {
        throw new Error("An account with this email already exists");
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // The work email decides the company. They still have to be let in.
    const company = await findCompanyForEmail(email);

    // Create new user with member profile in a transaction
    const newUser = await prisma.user.create({
        data: {
            name,
            email,
            password: hashedPassword,
            role: validRole,
            companyId: company?.id,
            memberProfile: {
                create: {
                    currentCompany: company?.name,
                    skills: [],
                    pastCompanies: [],
                    domains: [],
                    experienceLevel: "MID",
                    yearsOfExperience: 0,
                    preferredDomains: [],
                    preferredRoles: [],
                    isOpenToRefer: true,
                    profileCompleteness: 0,
                },
            },
        },
    });

    await prisma.event.create({ data: { type: "SIGNUP", userId: newUser.id } });
    await requestAccess(newUser, company);

    // Generate auth token
    const token = await generateToken({
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
    });

    return {
        message: "Signup successful",
        user: {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
        },
        token,
    };
}
