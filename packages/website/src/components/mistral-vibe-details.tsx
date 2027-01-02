// What the /mistral-vibe page says beyond its hero. Every claim here comes from
// public-docs/providers/mistral-vibe.md, so change the two together.

<<<<<<< HEAD
import {
  ArrowRight,
  Brain,
  Gauge,
  History,
  KeyRound,
  MessageCircle,
  SquareSlash,
} from "lucide-react";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { FeatureCell, FeatureSection } from "~/components/landing-page";
import { HairlineGrid } from "~/components/page-frame";
=======
import { Brain, Gauge, History, KeyRound, MessageCircle, SquareSlash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { QuietLink } from "~/components/quiet-link";
import { PICTURE_GAP_CLASS, Point, PointGrid, Section, SectionHead } from "~/components/section";
>>>>>>> refs/remotes/upstream/tags/v0.23.3
import { useLocalizePath } from "~/i18n";

const DOCS_PATH = "/docs/providers/mistral-vibe";

const FEATURES = [
  { key: "signIn", icon: KeyRound },
  { key: "thinking", icon: Brain },
  { key: "questions", icon: MessageCircle },
  { key: "commands", icon: SquareSlash },
  { key: "sessions", icon: History },
  { key: "usage", icon: Gauge },
] as const;

export function MistralVibeDocsLink() {
  const { t } = useTranslation();
  const localize = useLocalizePath();
<<<<<<< HEAD
  return (
    <div className="flex justify-center pt-4">
      <a
        href={localize(DOCS_PATH)}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-accent-text"
      >
        {t("agentPages.mistral-vibe.docsLink")}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </div>
  );
=======
  return <QuietLink href={localize(DOCS_PATH)}>{t("agentPages.mistral-vibe.docsLink")}</QuietLink>;
>>>>>>> refs/remotes/upstream/tags/v0.23.3
}

export function MistralVibeDetails() {
  const { t } = useTranslation();
<<<<<<< HEAD
  const localize = useLocalizePath();
  const links = React.useMemo(
    () => [{ href: localize(DOCS_PATH), label: t("agentPages.mistral-vibe.docsLink") }],
    [localize, t],
  );
  return (
    <FeatureSection
      title={t("agentPages.mistral-vibe.details.title")}
      description={t("agentPages.mistral-vibe.details.description")}
      links={links}
    >
      <HairlineGrid columns="3">
        {FEATURES.map((feature) => (
          <FeatureCell
            key={feature.key}
            icon={feature.icon}
            title={t(`agentPages.mistral-vibe.details.${feature.key}Title`)}
            description={t(`agentPages.mistral-vibe.details.${feature.key}Description`)}
          />
        ))}
      </HairlineGrid>
    </FeatureSection>
=======
  return (
    <Section>
      <SectionHead
        title={t("agentPages.mistral-vibe.details.title")}
        description={t("agentPages.mistral-vibe.details.description")}
      >
        <MistralVibeDocsLink />
      </SectionHead>
      <div className={PICTURE_GAP_CLASS}>
        <PointGrid>
          {FEATURES.map((feature) => (
            <Point
              key={feature.key}
              icon={feature.icon}
              title={t(`agentPages.mistral-vibe.details.${feature.key}Title`)}
              description={t(`agentPages.mistral-vibe.details.${feature.key}Description`)}
            />
          ))}
        </PointGrid>
      </div>
    </Section>
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  );
}
