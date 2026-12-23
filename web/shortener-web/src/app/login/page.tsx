import { Brand } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { buttonClasses } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Form";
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
    <div className="bg-grid flex min-h-dvh flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px] rounded-card border border-border bg-surface p-8">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Brand />
          <ThemeToggle />
        </div>

        <h1 className="m-0 mb-1.5 font-display text-[26px] font-extrabold tracking-[-0.02em]">
          Sign in
        </h1>
        <p className="m-0 mb-7 text-[15px] leading-normal text-text-secondary">
          {socialProviders.length > 0
            ? "Sign in to manage your links."
            : "Use your Klogs account to access the dashboard."}
        </p>

        {error && (
          <Notice tone="danger" className="mb-4">
            Sign-in failed. Please try again.
          </Notice>
        )}

        <a href={klogsHref} className={buttonClasses("primary", "md", "w-full")}>
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-surface">
            <KlogsMark size={15} />
          </span>
          Continue with Klogs
        </a>

        {socialProviders.length > 0 && (
          <>
            <div className="my-5 flex items-center gap-3 text-[13px] text-text-secondary">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="flex flex-col gap-3">
              {socialProviders.map((provider) => {
                const Icon = SOCIAL_ICONS[provider];
                const href = `/api/auth/signin-social?provider=${provider}${callbackQuery ? `&${callbackQuery}` : ""}`;
                return (
                  <a key={provider} href={href} className={buttonClasses("secondary", "md", "w-full")}>
                    <Icon />
                    {SOCIAL_LABELS[provider]}
                  </a>
                );
              })}
            </div>
          </>
        )}

        <p className="m-0 mt-6 text-center text-[13px] text-text-secondary">
          You will be redirected to your identity provider.
        </p>
      </div>
    </div>
  );
}
