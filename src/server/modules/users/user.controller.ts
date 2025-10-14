/**
 * User Controller
 * Handles HTTP logic for user and profile endpoints
 */

import { after, NextResponse } from 'next/server';
import { prisma } from '@/server/db/prisma';
import { AuthUser } from '@/server/auth/session';
import {
  validateBody,
  validationErrorResponse,
  UpdateProfileSchema,
  UpdateUserSchema,
  ContactInsightsSchema,
} from '@/server/http/validation';
import {
  withErrorHandler,
  successResponse,
  NotFoundError,
} from '@/server/http/errors';
import { getUserProfile } from './user.service';
import {
  getOrCreateMemberProfile,
  upsertMemberProfile,
} from '@/server/modules/members/member.service';
import { extractContactInsights } from '@/server/modules/ai/ai.service';
import { refreshMemberEmbedding } from '@/server/modules/embeddings/embedding.service';

// ============================================
// Get Current User
// ============================================

export async function getCurrentUserController(
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const userProfile = await getUserProfile(user.id);

    if (!userProfile) {
      throw new NotFoundError('User', user.id);
    }

    return successResponse(userProfile);
  });
}

// ============================================
// Get User Profile
// ============================================

export async function getUserProfileController(
  userId: string,
  currentUser: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    // Users can only view their own profile unless admin
    if (userId !== currentUser.id && currentUser.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const userProfile = await getUserProfile(userId);

    if (!userProfile) {
      throw new NotFoundError('User', userId);
    }

    return successResponse(userProfile);
  });
}

// ============================================
// Update Current User
// ============================================

export async function updateCurrentUserController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const { name } = UpdateUserSchema.parse(await req.json());
    await prisma.user.update({ where: { id: user.id }, data: { name } });
    return successResponse(await getUserProfile(user.id));
  });
}

// ============================================
// Member Profile
// ============================================

export async function getMemberProfileController(user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => successResponse(await getOrCreateMemberProfile(user.id)));
}

export async function updateMemberProfileController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const data = UpdateProfileSchema.parse(await req.json());
    const profile = await upsertMemberProfile(user.id, data);
    after(() => refreshMemberEmbedding(profile.id).catch(console.error));
    return successResponse(profile);
  });
}

// ============================================
// Get Contact Insights
// ============================================

export async function getContactInsightsController(
  req: Request
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = await validateBody(req, ContactInsightsSchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const { jobTitle, jobDescription, company } = validation.data!;

    const insights = await extractContactInsights(
      jobTitle,
      jobDescription,
      company
    );

    return successResponse({ insights });
  });
}

// ============================================
// Get User Preferences (API route compatibility)
// ============================================

export async function getUserPreferencesController(
  req: Request,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const profile = await getOrCreateMemberProfile(user.id);

    // Extract preferences from profile for settings page
    const preferences = (profile.preferences as Record<string, unknown>) || {};

    return successResponse({ 
      profile,
      preferences: {
        notifications: preferences.notifications || {
          emailNewReferrals: true,
          emailStatusUpdates: true,
          emailWeeklyDigest: false,
          emailJobRecommendations: true,
          emailSystemAnnouncements: true,
        },
        privacy: preferences.privacy || {
          profileVisible: true,
          showSkillsToRecruiters: true,
          showCompanyHistory: true,
          allowJobRecommendations: true,
        },
      },
    });
  });
}

// ============================================
// Update User Preferences
// ============================================

export async function updateUserPreferencesController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const data = UpdateProfileSchema.parse(await req.json());
    return successResponse({ profile: await upsertMemberProfile(user.id, data) });
  });
}
