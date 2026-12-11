import { router } from "expo-router";
import { isNative } from "@/constants/platform";
import { isFdroidBuild } from "@/constants/build-profile";
import { PairingHostIdentity } from "@/relay/pairing-host-identity";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Text, View } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { useIsCompactFormFactor } from "@/constants/layout";
import Link from "lucide-react-native/icons/link";
import type { HostProfile } from "@/types/host-connection";
<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
import {
  getHostRuntimeStore,
  isHostRuntimeConnected,
  useHosts,
  useHostMutations,
  type PasswordRequiredPairing,
} from "@/runtime/host-runtime";
import { machineName } from "@/hosts/replace-host";
import { ReplaceOldHostCard } from "@/components/hosts/replace-old-host";
import {
  describeBundleResults,
  isPairingBundle,
  pairEveryOffer,
  parsePairingBundle,
} from "@/relay/pairing-bundle";
import { getConnectionAuthFailureReason } from "@/utils/test-daemon-connection";
import { decodeOfferFragmentPayload } from "@/utils/daemon-endpoints";
import {
  parseConnectionOffer,
  parseConnectionOfferFromUrl,
  type ConnectionOffer,
} from "@getpaseo/protocol/connection-offer";
import { AdaptiveModalSheet, AdaptiveTextInput, type SheetHeader } from "./adaptive-modal-sheet";
=======
import { useHosts, useHostMutations, type PasswordRequiredPairing } from "@/runtime/host-runtime";
import { uriHostLabel } from "./direct-connection";
import { AdaptiveModalSheet, type SheetHeader } from "@/components/adaptive-modal-sheet";
import { getIsElectron, isWeb } from "@/constants/platform";
import {
  isPasswordRefusal,
  resolveHostRefusal,
  type HostRefusalPresentation,
} from "@/hosts/host-refusal";
import { HostRefusalInlineAlert } from "@/hosts/host-refusal-body";
import { getConnectionHelloRejection } from "@/utils/test-daemon-connection";
import { PairingTargetTracker } from "@/components/pair-link-credentials";
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
import { Button } from "@/components/ui/button";
import { Field, FormTextInput } from "@/components/ui/form-field";
import type { EditingTextInputHandle } from "@/components/ui/text-input";

const FLEX_ONE_STYLE = { flex: 1 } as const;

<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
=======
function parsedHostLabel(input: string): string {
  return uriHostLabel(input) ?? "host";
}

>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
const styles = StyleSheet.create((theme) => ({
  helper: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.base,
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing[3],
    marginTop: theme.spacing[2],
  },
}));

export interface PairLinkModalProps {
  visible: boolean;
  repairHost?: HostProfile;
  passwordRequired?: PasswordRequiredPairing;
  onClose: () => void;
  onCancel?: () => void;
  onSaved?: (result: {
    profile: HostProfile;
    serverId: string;
    hostname: string | null;
    isNewHost: boolean;
  }) => void;
}

export function PairLinkModal(props: PairLinkModalProps) {
  return (
    <PairLinkModalContent
      key={`${props.visible}:${props.passwordRequired?.link ?? ""}`}
      {...props}
    />
  );
}
function PairLinkModalContent({
  visible,
  onClose,
  onCancel,
  onSaved,
  repairHost,
  passwordRequired,
}: PairLinkModalProps) {
  const { t } = useTranslation();
  const daemons = useHosts();
  const { beginLinkPairing, upsertConnectionFromOffer } = useHostMutations();
  // Pair once, see every Mac: a link carrying one offer per Mac, and what pairing with each did.
  const [bundle, setBundle] = useState<ConnectionOffer[] | null>(null);
  const [bundleResult, setBundleResult] = useState<string | null>(null);
  const isMobile = useIsCompactFormFactor();

<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
  const [pairing] = useState(() => passwordRequired?.pairing ?? beginLinkPairing());
=======
  const offerUrlRef = useRef(initialUrl ?? "");
  const targetTracker = useRef(new PairingTargetTracker(initialUrl));
  const inputRef = useRef<EditingTextInputHandle>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [refusalPresentation, setRefusalPresentation] = useState<HostRefusalPresentation | null>(
    null,
  );
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(passwordRequired !== undefined);
  const offerUrlRef = useRef(passwordRequired?.link ?? "");
  const inputRef = useRef<EditingTextInputHandle>(null);
  const [preview, setPreview] = useState<ConnectionOffer | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  // A new server id whose name matches a host that can't be reached: offer to replace it before closing.
  const [pairedAgain, setPairedAgain] = useState<string | null>(null);

  const clearInput = useCallback(() => {
    offerUrlRef.current = "";
    setPreview(null);
    inputRef.current?.replaceText("");
<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
=======
    setPassword("");
    setNeedsPassword(false);
    setRefusalPresentation(null);
    resetPasswordInput();
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
  }, []);

  const pairIcon = useMemo(() => <ThemedLink size={16} />, []);

  const handleClose = useCallback(() => {
    if (isSaving) return;
    clearInput();
    setErrorMessage("");
    setPairedAgain(null);
    setBundle(null);
    setBundleResult(null);
    onClose();
  }, [isSaving, clearInput, onClose]);

  const handleCancel = useCallback(() => {
    if (isSaving) return;
    clearInput();
    setErrorMessage("");
    (onCancel ?? onClose)();
  }, [isSaving, clearInput, onCancel, onClose]);

  const hasStaleHost = useCallback(
    (profile: HostProfile, isNewHost: boolean) => {
      const name = machineName(profile.label);
      const stale = daemons.some(
        (other) =>
          other.serverId !== profile.serverId &&
          other.label !== other.serverId &&
          machineName(other.label) === name &&
          !isHostRuntimeConnected(getHostRuntimeStore().getSnapshot(other.serverId)),
      );
      return isNewHost && !repairHost && Boolean(name) && stale;
    },
    [daemons, repairHost],
  );

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    const raw = offerUrlRef.current.trim();
    if (bundle && !repairHost) {
      setIsSaving(true);
      setErrorMessage("");
      try {
<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
        const results = await pairEveryOffer(bundle, (offer) => upsertConnectionFromOffer(offer));
        clearInput();
        setBundle(null);
        setBundleResult(describeBundleResults(results));
=======
        setIsSaving(true);
        setErrorMessage("");
        setRefusalPresentation(null);
        const result = await pairing.submit(raw, password || undefined);
        if (result.status === "cancelled") return;
        const { profile, serverId, hostname } = result;
        const isNewHost = !daemons.some((daemon) => daemon.serverId === serverId);
        onSaved?.({ profile, serverId, hostname, isNewHost });
        handleClose();
      } catch (error) {
        const rejection = getConnectionHelloRejection(error);
        if (rejection) {
          const presentation = resolveHostRefusal({
            rejection,
            hostName: parsedHostLabel(raw),
            t,
            canUpdateApp: getIsElectron(),
            canScanQr: !isWeb,
          });
          setRefusalPresentation(presentation);
          setNeedsPassword(isPasswordRefusal(rejection));
          return;
        }
        const message =
          error instanceof Error ? error.message : t("pairing.link.errors.unableToPair");
        setErrorMessage(message);
        if (!isMobile) {
          Alert.alert(t("pairing.link.alert.failedTitle"), message);
        }
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
      } finally {
        setIsSaving(false);
      }
      return;
    }
    if (!raw) {
      setErrorMessage(t("pairing.link.errors.required"));
      return;
    }
    if (!raw.includes("#offer=")) {
      setErrorMessage(t("pairing.link.errors.missingOffer"));
      return;
    }

    const parsedOffer = (() => {
      try {
        const idx = raw.indexOf("#offer=");
        const encoded = raw.slice(idx + "#offer=".length).trim();
        if (!encoded) {
          throw new Error(t("pairing.link.errors.emptyOffer"));
        }
        const payload = decodeOfferFragmentPayload(encoded);
        return parseConnectionOffer(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : t("pairing.link.errors.invalid");
        setErrorMessage(message);
        if (!isMobile) {
          Alert.alert(t("pairing.link.alert.failedTitle"), message);
        }
        return null;
      }
    })();

    if (!parsedOffer) {
      return;
    }

    if (repairHost && parsedOffer.serverId !== repairHost.serverId) {
      setErrorMessage(
        "This code is for a different host. Get a new code from the host you are pairing again.",
      );
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");

      const isNewHost = !daemons.some((daemon) => daemon.serverId === parsedOffer.serverId);
      const outcome = await pairing.submit(raw, password || undefined);
      if (outcome.status === "cancelled") return;
      const { profile } = outcome;
      onSaved?.({
        profile,
        serverId: parsedOffer.serverId,
        hostname: parsedOffer.hostLabel ?? null,
        isNewHost,
      });
      if (hasStaleHost(profile, isNewHost)) {
        clearInput();
        setPairedAgain(profile.serverId);
        return;
      }
      handleClose();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t("pairing.link.errors.unableToPair");
      setErrorMessage(message);
      if (getConnectionAuthFailureReason(error)) {
        setNeedsPassword(true);
        return;
      }
      if (!isMobile) {
        Alert.alert(t("pairing.link.alert.failedTitle"), message);
      }
    } finally {
      setIsSaving(false);
    }
  }, [
    bundle,
    clearInput,
    daemons,
    handleClose,
    hasStaleHost,
    isMobile,
    isSaving,
    onSaved,
    repairHost,
    t,
    upsertConnectionFromOffer,
    pairing,
    password,
  ]);

  const handleChangeOfferUrl = useCallback((next: string) => {
    if (offerUrlRef.current !== next) {
      setPassword("");
      setNeedsPassword(false);
<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
=======
      resetPasswordInput();
      setErrorMessage("");
      setRefusalPresentation(null);
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx
    }
    offerUrlRef.current = next;
    if (isPairingBundle(next)) {
      setPreview(null);
      try {
        setBundle(parsePairingBundle(next));
        setErrorMessage("");
      } catch (error) {
        setBundle(null);
        setErrorMessage(error instanceof Error ? error.message : "Invalid pairing link");
      }
      return;
    }
    setBundle(null);
    try {
      setPreview(parseConnectionOfferFromUrl(next));
      setErrorMessage("");
    } catch (error) {
      setPreview(null);
      setErrorMessage(error instanceof Error ? error.message : "Invalid pairing offer");
    }
  }, []);

  const handleSavePress = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const header = useMemo<SheetHeader>(() => ({ title: t("pairing.link.title") }), [t]);

  // Rendered only when repairHost is set; the guard restates that condition for the type checker.
  const handleScanPress = useCallback(() => {
    if (!repairHost) return;
    handleClose();
    router.push({
      pathname: "/pair-scan",
      params: { source: "settings", repairServerId: repairHost.serverId },
    });
  }, [handleClose, repairHost]);

  return (
    <AdaptiveModalSheet
      header={header}
      visible={visible}
      onClose={handleClose}
      testID="pair-link-modal"
    >
<<<<<<< HEAD:packages/app/src/components/pair-link-modal.tsx
      {pairedAgain ? (
        <View testID="pair-link-paired-again">
          <ReplaceOldHostCard
            serverId={pairedAgain}
            assumeOnline={pairedAgain}
            onReplaced={handleClose}
          />
          <Button variant="secondary" onPress={handleClose} testID="pair-link-done">
            Done
          </Button>
        </View>
      ) : (
        <>
          <Text style={styles.helper}>{t("pairing.link.helper")}</Text>
          {repairHost && isNative && !isFdroidBuild ? (
            <Button variant="secondary" onPress={handleScanPress}>
              Scan QR code
            </Button>
          ) : null}
=======
      <Text style={styles.helper}>{t("pairing.link.helper")}</Text>

      <Field label={t("pairing.link.label")} error={errorMessage || null}>
        <FormTextInput
          ref={inputRef}
          initialValue={initialUrl}
          testID="pair-link-input"
          nativeID="pair-link-input"
          accessibilityLabel={t("pairing.link.label")}
          onChangeText={handleChangeOfferUrl}
          placeholder="https://app.paseo.sh/#offer=..."
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          invalid={errorMessage.length > 0}
        />
      </Field>
      {refusalPresentation ? (
        <HostRefusalInlineAlert presentation={refusalPresentation} testID="pair-link-refusal" />
      ) : null}

      {needsPassword ? (
        <Field
          label={t("pairing.hostPassword.title", { host: parsedHostLabel(offerUrlRef.current) })}
        >
          <FormTextInput
            testID="pair-link-password-input"
            resetKey={`pair-link-password-${passwordResetKey}`}
            accessibilityLabel={t("pairing.hostPassword.label")}
            placeholder={t("pairing.hostPassword.label")}
            onChangeText={setPassword}
            autoFocus
            secureTextEntry
            revealable
            revealAccessibilityLabel={t("pairing.direct.passwordVisibility.show")}
            hideAccessibilityLabel={t("pairing.direct.passwordVisibility.hide")}
          />
        </Field>
      ) : null}
>>>>>>> refs/remotes/upstream/tags/v0.20.1:packages/app/src/hosts/add-host/internal/pair-link-modal.tsx

          <View style={styles.field}>
            <Text style={styles.label}>{t("pairing.link.label")}</Text>
            <AdaptiveTextInput
              ref={inputRef}
              initialValue={passwordRequired?.link}
              testID="pair-link-input"
              nativeID="pair-link-input"
              accessibilityLabel={t("pairing.link.label")}
              onChangeText={handleChangeOfferUrl}
              placeholder="fulcra://pair#offer=..."
              placeholderTextColor={theme.colors.foregroundMuted}
              style={styles.input}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
          </View>

          {needsPassword ? (
            <View style={styles.field}>
              <Text style={styles.label}>{t("pairing.hostPassword.label")}</Text>
              <AdaptiveTextInput
                testID="pair-link-password-input"
                onChangeText={setPassword}
                secureTextEntry
                style={styles.input}
              />
            </View>
          ) : null}
          {preview ? <PairingHostIdentity offer={preview} /> : null}
          {bundle ? (
            <View testID="pair-link-bundle">
              <Text style={styles.helper}>
                This link pairs this device with {bundle.length}{" "}
                {bundle.length === 1 ? "Mac" : "Macs"}. Check each one before pairing.
              </Text>
              {bundle.map((offer) => (
                <PairingHostIdentity key={offer.serverId} offer={offer} />
              ))}
            </View>
          ) : null}
          {bundleResult ? (
            <Text style={styles.helper} testID="pair-link-bundle-result">
              {bundleResult}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button
              style={FLEX_ONE_STYLE}
              variant="secondary"
              onPress={handleCancel}
              disabled={isSaving}
              testID="pair-link-cancel"
              accessibilityRole="button"
              accessibilityLabel={t("pairing.link.actions.cancel")}
            >
              {t("pairing.link.actions.cancel")}
            </Button>
            <Button
              style={FLEX_ONE_STYLE}
              variant="default"
              onPress={handleSavePress}
              disabled={isSaving || (!preview && !bundle)}
              testID="pair-link-submit"
              accessibilityRole="button"
              accessibilityLabel={t("pairing.link.actions.pair")}
              leftIcon={pairIcon}
            >
              {isSaving ? t("pairing.link.actions.pairing") : t("pairing.link.actions.pair")}
            </Button>
          </View>
        </>
      )}
    </AdaptiveModalSheet>
  );
}

const ThemedLink = withUnistyles(Link, (theme) => ({ color: theme.colors.accentForeground }));
