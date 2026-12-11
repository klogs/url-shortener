import { LoginBrand } from "@/components/LoginBrand";
import { KlogsMark } from "@/components/KlogsMark";
import { enabledSocialProviders } from "@/auth";
import type { SocialProvider } from "@/lib/socialToken";

interface Props {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

const SOCIAL_LABELS: Record<SocialProvider, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const SOCIAL_ICONS: Record<SocialProvider, () => React.JSX.Element> = {
  google: GoogleIcon,
  github: GitHubIcon,
};

export default async function LoginPage({ searchParams }: Props) {
  const { callbackUrl, error } = await searchParams;
  const callbackQuery = callbackUrl ? `callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
  const klogsHref = `/api/auth/signin-klogs${callbackQuery ? `?${callbackQuery}` : ""}`;
  const socialProviders = enabledSocialProviders();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-edge bg-raised p-8 shadow-sm">
        <LoginBrand />

        <h1 className="text-xl font-semibold tracking-tight mb-1">Sign in</h1>
        <p className="text-sm text-muted mb-8">
          {socialProviders.length > 0
            ? "Sign in to manage your links."
            : "Use your Klogs account to access the dashboard."}
        </p>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-500">
            Sign-in failed. Please try again.
          </p>
        )}

        <a
          href={klogsHref}
          className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg
            bg-linear-to-r from-[#0a3fd6] via-brand-600 to-brand-500 px-4 py-2.5 text-sm font-semibold
            text-white shadow-sm shadow-brand-600/30 ring-1 ring-inset ring-white/10
            transition-[filter,box-shadow] hover:brightness-110 hover:shadow-md hover:shadow-brand-600/40"
        >
          {/* Cyan glow taken from the logo's accent colour */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 top-1/2 h-16 w-24 -translate-y-1/2 rounded-full
              bg-brand-300/35 blur-2xl transition-opacity group-hover:opacity-80"
          />
          <span className="relative flex h-6 w-6 items-center justify-center rounded-md bg-white shadow-sm">
            <KlogsMark size={15} />
          </span>
          <span className="relative">Continue with Klogs</span>
        </a>

        {socialProviders.length > 0 && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-edge" />
              or
              <span className="h-px flex-1 bg-edge" />
            </div>

            <div className="space-y-3">
              {socialProviders.map((provider) => {
                const Icon = SOCIAL_ICONS[provider];
                const href = `/api/auth/signin-social?provider=${provider}${callbackQuery ? `&${callbackQuery}` : ""}`;
                return (
                  <a
                    key={provider}
                    href={href}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-edge
                      bg-background hover:bg-raised px-4 py-2.5 text-sm font-semibold transition-colors"
                  >
                    <Icon />
                    {SOCIAL_LABELS[provider]}
                  </a>
                );
              })}
            </div>
          </>
        )}

        <p className="mt-6 text-center text-xs text-muted">
          You will be redirected to your identity provider.
        </p>
      </div>
    </div>
  );
}
