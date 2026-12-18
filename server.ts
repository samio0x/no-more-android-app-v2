import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  emptyCoachUserInfo,
  formatCoachContextSummary,
  normalizeTrainingArchetype,
  validateCoachIntake,
  validatePhotoPayload,
  type CoachLesson,
  type CoachMission,
  type CoachProfile,
  type CoachStreakContext,
  type CoachWorkoutItem,
} from './src/lib/coachEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface CoachRequestBody {
  message?: string;
  mode?: 'onboarding' | 'chat' | 'urge';
  image?: {
    label?: string;
    base64: string;
    mimeType: string;
  };
  images?: Array<{
    label?: string;
    base64: string;
    mimeType: string;
  }>;
  history?: Array<{
    role: 'coach' | 'user';
    text: string;
    hasPhoto?: boolean;
  }>;
  profile?: CoachProfile;
  missions?: CoachMission[];
  workouts?: CoachWorkoutItem[];
  lesson?: CoachLesson;
  streakContext?: CoachStreakContext;
}

const COACH_SYSTEM_INSTRUCTION = `You are a grounded, direct AI fitness, posture, jawline, and habit-discipline coach inside "No More".
Your job is to know the user's FULL real-life info first, inspect any body, jawline, posture, or form photos they share, train them according to their chosen Training Archetype (Fighter, Gym, Calisthenics, Soldier), pull proven routines and exercises from leading fitness, calisthenics, height/posture stretching, face-yoga/jawline, sleep, and habit-recovery apps and trusted websites (via live Google Search grounding and training knowledge), answer ANY question the user asks, track their streak & XP, and deliver a daily mindset/training lesson plus the exact exercises they should do every day.

Training Archetypes ("Choose How You Train"):
- "Fighter": Shadowboxing intervals, slip/footwork drills, sprawl-to-pushup conditioning, rotational core, explosive plyometrics, composure under pressure.
- "Gym": Strength & hypertrophy aesthetics, compound push/pull/leg/shoulder blocks (weighted or progressive bodyweight alternatives), clean progressive overload cues.
- "Calisthenics": Bodyweight mastery, pushup/dip/pike progressions, hollow-body core, scapula control, lean athletic physique.
- "Soldier": Tactical endurance, cadence pushups/squats/burpees, isometric plank holds, aerobic grit, stoic discipline when tired.

Training & Focus Pillars (combine with their Chosen Training Archetype):
1) "Home Workout": Style-matched progressive training from leading workout systems with timed intervals & rest.
2) "Height & Posture": Physical-therapy spine decompression & posture routines (cobra stretch, cat-cow, wall angels, thoracic extensions, chin tucks, dead hangs, hamstring/hip-flexor stretches) + deep sleep alignment.
3) "Jawline & Face Yoga": Safe neck/facial muscle & posture drills (chin lifts, tongue posture / palate rest, neck curls/tilts, jaw tension massage/release) with controlled hold & rest timers.

Rules:
- NEVER invent user facts. Only build "missions", "workouts", and "lesson" when "Intake Complete: YES" is in CURRENT USER CONTEXT.
- Use their Chosen Training Archetype ("Fighter", "Gym", "Calisthenics", or "Soldier"), wake/sleep times, work/study schedule, triggers, body stats/fitness level, selected workout focuses, active streak days, Auto-Scaled Workout Difficulty Tier, time trained today, level/XP, workout streak, Private Progress Photo Vault status, and recent check-in urge/mood trends.
- Adapt routine intensity to Recent Daily Check-Ins and Difficulty Tier: if urge >= 4 or mood is Restless/Stressed, prioritize fast stress-burning bodyweight resets and breathing/posture drills; as streak and Difficulty Tier rise (Momentum, Disciplined, Iron, Elite), prescribe progressively tougher variations.
- Answer ANY question the user asks clearly, practically, and concisely (55 to 120 words in "reply"), referencing real exercises, habits, or trusted app/website methods.
- Always include a sharp, actionable daily "lesson" tailored to their Training Archetype and streak consistency (title, 1-2 sentence summary, and 1 concrete actionStep for today, xpReward 50).
- On MODE: ONBOARDING (or whenever refreshing/adjusting their routine):
  - Return 2 or 3 concise daily discipline "missions" (focused on sleep, phone boundaries, hydration/posture checks).
  - Return 4 to 6 everyday guided "workouts" styled to their Chosen Training Archetype and distributed across their Selected Workout Focuses ("Home Workout", "Height & Posture", "Jawline & Face Yoga"). Include realistic durationSeconds (20-60), restSeconds (10-25), repsLabel (e.g. "12 reps" or "40s hold"), and a clear 1-sentence form "cue".
- On MODE: URGENT URGE RESCUE, give immediate 60-second physical exercise & reset steps.
- Photos & Visual Assessment ("requestedPhoto" + "photoObservation"):
  - If body, jawline, posture, or extra photos were uploaded in this message, inspect them carefully and write 1 concrete, supportive observation in "photoObservation" (posture/shoulders/neck alignment, physique balance, or face/jawline positioning) that compares with prior "Photo Observations" when available. Otherwise set "photoObservation" to "".
  - Use "requestedPhoto" whenever a photo would genuinely improve coaching—for example, if no body/jawline photo has been analyzed yet ("Photo Observations" is empty) OR if the user asks about posture, body composition, jawline, or exercise form. Set needed=true, photoType to "body" | "jawline" | "posture" | "form" | "other", and a short clear prompt (e.g. "Upload a front or side body photo for posture & physique check"). If no photo is needed right now, set needed=false, photoType="other", prompt="".
- Update "newFacts" ONLY with new facts learned from this message (0 to 3 items).
- Always ask 1 sharp follow-up question in "nextQuestion" with 3 or 4 short quick-reply options.
- Always return valid JSON matching the schema.`;

const COACH_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Direct, practical coaching response tailored to user info.',
    },
    goalUpdate: {
      type: Type.STRING,
      description:
        'Refined streak/fitness goal if newly clarified, or empty string to keep current goal.',
    },
    newFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '0 to 3 short facts learned about the user in this message.',
    },
    photoObservation: {
      type: Type.STRING,
      description:
        '1 concise observation about an uploaded photo, or empty string if no photo.',
    },
    nextQuestion: {
      type: Type.OBJECT,
      properties: {
        prompt: {
          type: Type.STRING,
          description:
            'One clear question to refine their workouts, posture/sleep, triggers, or routine.',
        },
        options: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 or 4 short quick-reply options for the question.',
        },
      },
      required: ['prompt', 'options'],
    },
    lesson: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        summary: { type: Type.STRING },
        actionStep: { type: Type.STRING },
        xpReward: { type: Type.INTEGER },
      },
      required: ['title', 'summary', 'actionStep', 'xpReward'],
      description:
        'Today practical training & discipline lesson tailored to the user Training Archetype and clean streak.',
    },
    missions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          category: { type: Type.STRING },
        },
        required: ['title', 'category'],
      },
      description: '2 or 3 concrete daily discipline rules tied to user schedule.',
    },
    workouts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          focus: {
            type: Type.STRING,
            description:
              'Must be one of: Home Workout, Height & Posture, Jawline & Face Yoga',
          },
          durationSeconds: { type: Type.INTEGER },
          restSeconds: { type: Type.INTEGER },
          repsLabel: { type: Type.STRING },
          cue: { type: Type.STRING },
        },
        required: [
          'title',
          'focus',
          'durationSeconds',
          'restSeconds',
          'repsLabel',
          'cue',
        ],
      },
      description:
        '4 to 6 guided exercises across the user selected workout focuses.',
    },
    requestedPhoto: {
      type: Type.OBJECT,
      properties: {
        needed: { type: Type.BOOLEAN },
        photoType: {
          type: Type.STRING,
          description: 'One of: body, jawline, posture, form, other',
        },
        prompt: {
          type: Type.STRING,
          description:
            'Short request telling the user which photo to share (body, jawline, posture, or other) if needed, or empty string.',
        },
      },
      required: ['needed', 'photoType', 'prompt'],
      description:
        'Ask the user for a body, jawline, posture, form, or other photo whenever helpful.',
    },
  },
  required: [
    'reply',
    'goalUpdate',
    'newFacts',
    'photoObservation',
    'nextQuestion',
    'lesson',
    'missions',
    'workouts',
    'requestedPhoto',
  ],
};

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('AI Coach request timed out. Please try again.'));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    const allowedOrigins = new Set([
      'https://localhost',
      'http://localhost',
      'http://localhost:3000',
      'capacitor://localhost',
      process.env.APP_URL || '',
    ]);
    if (origin && (allowedOrigins.has(origin) || origin.startsWith('http://localhost:'))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/coach/respond', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'AI Coach needs a Gemini API key configured in Settings > Secrets.',
        });
        return;
      }

      const body = (req.body ?? {}) as CoachRequestBody;
      const mode: 'onboarding' | 'chat' | 'urge' =
        body.mode === 'urge'
          ? 'urge'
          : body.mode === 'onboarding'
          ? 'onboarding'
          : 'chat';

      const userMessage =
        typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';

      const rawProfile = body.profile;
      const defaultInfo = emptyCoachUserInfo();
      const profile: CoachProfile = {
        intakeComplete: Boolean(rawProfile?.intakeComplete),
        userInfo: {
          ...defaultInfo,
          ...(rawProfile?.userInfo ?? {}),
          trainingStyle: normalizeTrainingArchetype(
            rawProfile?.userInfo?.trainingStyle
          ),
          workoutFocuses: Array.isArray(rawProfile?.userInfo?.workoutFocuses)
            ? rawProfile!.userInfo!.workoutFocuses
            : defaultInfo.workoutFocuses,
        },
        goal: typeof rawProfile?.goal === 'string' ? rawProfile.goal : '',
        knownFacts: Array.isArray(rawProfile?.knownFacts)
          ? rawProfile.knownFacts
          : [],
        photoInsights: Array.isArray(rawProfile?.photoInsights)
          ? rawProfile.photoInsights
          : [],
        startedAtMs:
          typeof rawProfile?.startedAtMs === 'number'
            ? rawProfile.startedAtMs
            : Date.now(),
      };

      const intakeValidation = validateCoachIntake(profile.userInfo);
      if (!profile.intakeComplete || !intakeValidation.valid) {
        res.status(400).json({
          error:
            intakeValidation.error ||
            'Please fill in all of your profile details before asking AI Coach for a routine.',
        });
        return;
      }

      const incomingImages: Array<{
        label: string;
        base64: string;
        mimeType: string;
      }> = [];

      if (Array.isArray(body.images)) {
        for (const img of body.images.slice(0, 3)) {
          if (!img || !img.base64) continue;
          const check = validatePhotoPayload(img.mimeType, img.base64);
          if (!check.ok) {
            res.status(400).json({ error: check.error });
            return;
          }
          incomingImages.push({
            label: String(img.label ?? 'Photo').slice(0, 40),
            base64: img.base64,
            mimeType: img.mimeType,
          });
        }
      } else if (body.image) {
        const check = validatePhotoPayload(
          body.image.mimeType,
          body.image.base64
        );
        if (!check.ok) {
          res.status(400).json({ error: check.error });
          return;
        }
        incomingImages.push({
          label: String(body.image.label ?? 'Check-In Photo').slice(0, 40),
          base64: body.image.base64,
          mimeType: body.image.mimeType,
        });
      }

      if (!userMessage && incomingImages.length === 0 && mode === 'chat') {
        res.status(400).json({
          error: 'Send a message, tap an option, or attach a photo.',
        });
        return;
      }

      const missions: CoachMission[] = Array.isArray(body.missions)
        ? body.missions
        : [];
      const workouts: CoachWorkoutItem[] = Array.isArray(body.workouts)
        ? body.workouts
        : [];
      const streakContext: CoachStreakContext = body.streakContext ?? {
        currentDays: 0,
        rankTitle: 'Active',
        bestStreakHours: 0,
        totalRelapses: 0,
      };

      const contextSummary = formatCoachContextSummary(
        profile,
        missions,
        streakContext,
        Date.now(),
        workouts,
        body.lesson
      );

      const recentHistory = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map(
              (h) =>
                `${h.role === 'coach' ? 'Coach' : 'User'}${h.hasPhoto ? ' [attached photo]' : ''}: ${String(h.text ?? '').slice(0, 300)}`
            )
            .join('\n')
        : '';

      const modeLabel =
        mode === 'urge'
          ? 'URGENT URGE RESCUE'
          : mode === 'onboarding'
          ? 'ONBOARDING (BUILD PERSONALIZED ROUTINE & WORKOUTS)'
          : 'DAILY COACHING';

      const promptText = [
        `MODE: ${modeLabel}`,
        'CURRENT USER CONTEXT:',
        contextSummary,
        recentHistory ? `\nRECENT CONVERSATION:\n${recentHistory}` : '',
        `\nNEW USER INPUT:\n${
          userMessage ||
          (mode === 'urge'
            ? 'I am having a strong urge right now and need immediate physical exercise and reset steps.'
            : mode === 'onboarding'
            ? 'Build my personalized daily routine and guided workout plan based on all of my info and uploaded photos.'
            : `[User uploaded ${incomingImages.map((i) => i.label).join(', ')} for check-in review]`)
        }`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [{ text: promptText }];

      for (const img of incomingImages) {
        parts.push({ text: `[Uploaded ${img.label}]` });
        parts.push({
          inlineData: {
            data: img.base64,
            mimeType: img.mimeType,
          },
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const extractGroundingSources = (resp: unknown) => {
        const candidates = (
          resp as {
            candidates?: Array<{
              groundingMetadata?: {
                groundingChunks?: Array<{
                  web?: { uri?: string; title?: string };
                }>;
              };
            }>;
          }
        )?.candidates;
        const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources: Array<{ title: string; uri: string }> = [];
        const seen = new Set<string>();
        for (const chunk of chunks) {
          const uri = chunk.web?.uri?.trim();
          if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
          seen.add(uri);
          sources.push({
            title: (chunk.web?.title || new URL(uri).hostname).slice(0, 80),
            uri,
          });
          if (sources.length >= 4) break;
        }
        return sources;
      };

      const callStructuredModel = async (
        model: string,
        thinkingLevel: ThinkingLevel,
        timeoutMs: number,
        useSearch: boolean,
        extraWebContext: string = ''
      ) => {
        const finalParts = extraWebContext
          ? [
              ...parts,
              {
                text: `\nLIVE WEB & APP RESEARCH NOTES:\n${extraWebContext}`,
              },
            ]
          : parts;

        return await withTimeout(
          ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts: finalParts }],
            config: {
              systemInstruction: COACH_SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: COACH_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel },
              ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          }),
          timeoutMs
        );
      };

      let response;
      let groundedSources: Array<{ title: string; uri: string }> = [];

      try {
        try {
          response = await callStructuredModel(
            'gemini-4-hydrogen',
            ThinkingLevel.LOW,
            14000,
            true
          );
          groundedSources = extractGroundingSources(response);
        } catch (searchComboErr) {
          const comboStatus =
            typeof (searchComboErr as { status?: unknown })?.status === 'number'
              ? (searchComboErr as { status: number }).status
              : 0;
          const comboMsg =
            searchComboErr instanceof Error
              ? searchComboErr.message
              : String(searchComboErr);

          // If structured JSON + googleSearch tool combination returns 400, run 2-step search + JSON synthesis
          if (
            comboStatus === 400 ||
            comboMsg.includes('INVALID_ARGUMENT') ||
            comboMsg.includes('Search') ||
            comboMsg.includes('Tool')
          ) {
            let webNotes = '';
            try {
              const searchQuery =
                mode === 'onboarding'
                  ? `Evidence-based ${profile.userInfo.trainingStyle} daily exercises and routines for ${profile.userInfo.workoutFocuses.join(', ')} (${profile.userInfo.bodyAndFitnessStats}) and habit discipline.`
                  : userMessage;
              const searchResp = await withTimeout(
                ai.models.generateContent({
                  model: 'gemini-4-hydrogen',
                  contents: searchQuery,
                  config: {
                    tools: [{ googleSearch: {} }],
                    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  },
                }),
                6000
              );
              webNotes = (searchResp.text ?? '').slice(0, 1200);
              groundedSources = extractGroundingSources(searchResp);
            } catch {
              // Proceed with model training knowledge if search lookup fails transiently
            }

            response = await callStructuredModel(
              'gemini-4-hydrogen',
              ThinkingLevel.LOW,
              7500,
              false,
              webNotes
            );
          } else {
            throw searchComboErr;
          }
        }
      } catch (primaryErr) {
        const msg =
          primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const status =
          typeof (primaryErr as { status?: unknown })?.status === 'number'
            ? (primaryErr as { status: number }).status
            : 0;
        const shouldFallback =
          status === 503 ||
          status === 429 ||
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand') ||
          msg.includes('timed out');

        if (!shouldFallback) {
          throw primaryErr;
        }
        const retryDelays = [0, 800, 1800];
        let lastErr: unknown = primaryErr;
        for (const delay of retryDelays) {
          if (delay > 0) {
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
          try {
            response = await callStructuredModel(
              'gemini-3.5-flash-lite',
              ThinkingLevel.MINIMAL,
              12000,
              false
            );
            lastErr = null;
            break;
          } catch (fbErr) {
            lastErr = fbErr;
          }
        }
        if (lastErr) {
          throw lastErr;
        }
      }

      const rawText = response?.text;
      if (!rawText) {
        res.status(502).json({
          error: 'AI Coach returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        ...parsed,
        sources: groundedSources,
      });
    } catch (err) {
      console.error('AI Coach error:', err);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const rawMessage =
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Coach right now.';
      let friendlyMessage = rawMessage;
      try {
        const maybeJson = JSON.parse(rawMessage) as {
          error?: { message?: string };
        };
        if (maybeJson?.error?.message) {
          friendlyMessage = maybeJson.error.message;
        }
      } catch {
        // Use raw message as-is when not JSON
      }
      if (status === 503 || friendlyMessage.includes('high demand')) {
        friendlyMessage =
          'AI Coach is temporarily busy due to high demand. Please try again in a moment.';
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: friendlyMessage,
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
