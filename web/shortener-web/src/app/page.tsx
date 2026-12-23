import Link from "next/link";
import ShortenForm from "@/components/ShortenForm";
import { HomeNav } from "@/components/HomeNav";
import { Icon, type IconName } from "@/components/ui/Icon";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "chain", title: "Permanent links", text: "Links that never expire, managed from one place." },
  { icon: "trend", title: "Analytics", text: "See how every short link performs." },
  { icon: "globe", title: "Custom domains", text: "Short links on your own brand's domain." },
];

export default function HomePage() {
  return (
    <div className="bg-grid flex min-h-dvh flex-1 flex-col items-center">
      <HomeNav />

      <main className="flex w-full max-w-[880px] flex-col items-center gap-7 px-6 pt-12 pb-16 text-center sm:pt-[72px]">
        <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-[7px] text-[13px] font-semibold text-accent">
          <Icon name="bolt" size={14} strokeWidth={2.4} />
          Fast &amp; reliable link shortening
        </span>

        <h1 className="m-0 font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[60px]">
          Shorten your links in seconds
        </h1>
        <p className="m-0 max-w-[560px] text-[17px] leading-[1.55] text-text-secondary sm:text-[19px]">
          Paste any URL below to get a short link instantly — no sign-up needed.
        </p>

        <div className="mt-3 flex w-full flex-col gap-2.5 text-left">
          <ShortenForm />
          <div className="flex flex-wrap justify-between gap-3 px-1 pt-1.5 text-sm text-text-secondary">
            <span className="inline-flex items-center gap-2">
              <Icon name="clock" size={16} />
              Free links expire after 7 days.
            </span>
            <span>
              <Link href="/app" className="font-semibold text-accent hover:text-accent-hover">
                Sign in
              </Link>{" "}
              for permanent links, analytics and custom domains
            </span>
          </div>
        </div>
      </main>

      <section
        aria-label="With an account"
        className="grid w-full max-w-[1000px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 px-6 pb-[72px]"
      >
        {FEATURES.map((feature) => (
          <div
            key={feature.title}
            className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-6"
          >
            <Icon name={feature.icon} size={24} className="text-accent" />
            <div className="font-display text-lg font-bold">{feature.title}</div>
            <div className="text-[15px] leading-normal text-text-secondary">{feature.text}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
