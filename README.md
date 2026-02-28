[中文](README.zh-CN.md) | English

# Love Recipe

Private recipe and affection-ledger web app for couples/families.

## Stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase (Auth, Postgres, Storage)
- OpenAI Images API (recipe cover generation)

## Milestone 1 (completed)
- Project structure and warm scrapbook UI base
- Magic-link authentication endpoints
- Space/member domain APIs
- Recipe/order/ledger core APIs
- SQL migration with RLS policies

## Milestone 2 (completed for recipes)
- Recipe list page
- Recipe create form with step editor
- Recipe detail page
- Recipe edit page
- Cover actions (AI generate / URL update)

## Milestone 3 (completed for order + ledger basics)
- Orders board UI (create, accept, cooked, redeem)
- Ledger page with real redeemed entries
- Settings page UI (create space, join by code, generate invites)
- Home dashboard uses live space data

## Milestone 4 (completed for upload + member management basics)
- Signed upload API for Supabase Storage
- Recipe cover file picker upload flow (signed URL)
- Settings member panel (list members, update role, remove member)
- Additional RLS migration for member profile visibility in same space

## Local setup
1. Copy `.env.example` to `.env.local` and fill values.
2. Install deps: `npm install`
3. Run dev server: `npm run dev`
4. Apply SQL migration to your Supabase project:
   - Run `supabase/migrations/202602280001_init.sql`
   - Run `supabase/migrations/202602280002_users_member_visibility.sql`
5. Create storage bucket (name from `SUPABASE_STORAGE_BUCKET`, default: `recipe-media`)
   - Set bucket to public (for simple image rendering in MVP)
6. Configure Supabase Auth URL settings
   - `Authentication -> URL Configuration -> Site URL` set to `http://localhost:3000`
   - Add redirect URL: `http://localhost:3000/auth/callback`

## API endpoints included
- `POST /api/auth/magic-link`
- `POST /api/auth/signout`
- `GET|POST /api/spaces`
- `POST /api/spaces/join`
- `POST /api/spaces/:spaceId/invitations`
- `GET /api/spaces/:spaceId/members`
- `PATCH|DELETE /api/spaces/:spaceId/members/:memberUserId`
- `GET|POST /api/recipes`
- `GET|PATCH /api/recipes/:id`
- `POST /api/recipes/:id/cover/upload`
- `POST /api/recipes/:id/cover/generate`
- `POST /api/storage/signed-upload`
- `GET|POST /api/orders`
- `PATCH /api/orders/:id/status`
- `POST /api/orders/:id/redeem`
- `GET /api/ledger?spaceId=...`
- `GET /api/dashboard?spaceId=...`

## Next implementation steps
1. Add avatar/profile editing and richer member metadata.
2. Add stronger validation + tests for state transitions and RLS edge cases.
3. Add image placeholder generation and caching strategy.
4. Add optimistic UI and toast feedback consistency across all forms.
