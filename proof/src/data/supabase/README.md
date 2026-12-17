# SupabaseDataStore

`DataStore` on top of Supabase, active with `EXPO_PUBLIC_DATA_BACKEND=supabase`.

- `client.ts`: Supabase client as in the React Native guide (session in AsyncStorage, token refresh only in the foreground).
- `SupabaseDataStore.ts`: every DataStore method. Row Level Security (supabase/migrations) decides what a user sees; this class only maps rows and errors.
- `rows.ts`: PostgREST rows (snake_case) to app types (camelCase).
- `readPhoto(.web).ts`: bytes of a camera photo for the Storage upload.
- `__integration__/`: tests against the local stack (`npx supabase start`, then `npm run test:integration`).

Accounts are anonymous Supabase users until Apple/Google sign-in (step 6). A session without a profile is an onboarding that broke off; `createProfile` reuses it.
