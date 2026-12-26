import Svg, { Path, Text as SvgText } from "react-native-svg";
import { withUnistyles } from "react-native-unistyles";
import type { Theme } from "@/styles/theme";

const foregroundColorMapping = (theme: Theme) => ({
  color: theme.colors.foreground,
});

export interface PaseoLogoProps {
  size?: number;
  color?: string;
}

export interface PaseoLockupProps {
  height?: number;
  color?: string;
}

// The Fulcra mark (`assets/images/fulcra-v1/mark.svg`), with its gaps drawn as space, so that it takes any
// colour without an SVG mask. The names in this file stay upstream's, so that each user of them stays as it is.
const FULCRA_MARK_PATH =
  "M340.0 0.0A340 340 0 0 0 280.3 -192.5L142.6 -92.5A170 170 0 0 1 170.0 0.0ZM269.7 -207.1A340 340 0 0 0 113.6 -320.5L61.0 -158.7A170 170 0 0 1 132.0 -107.1ZM110.1 -367.9A384 384 0 0 0 -110.1 -367.9L-43.9 -164.2A170 170 0 0 1 43.9 -164.2ZM-113.6 -320.5A340 340 0 0 0 -269.7 -207.1L-132.0 -107.1A170 170 0 0 1 -61.0 -158.7ZM-280.3 -192.5A340 340 0 0 0 -340.0 -0.0L-170.0 -0.0A170 170 0 0 1 -142.6 -92.5ZM-340 18H-170V300H-340ZM170 18H340V300H170Z";

export const PASEO_LOCKUP_WIDTH = 580;
export const PASEO_LOCKUP_HEIGHT = 144;
export const PASEO_LOCKUP_STROKE_WIDTH = 12.49;
function PaseoLogoMark({ size = 64, color }: PaseoLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 700 700" fill="none">
      <Path
        d={FULCRA_MARK_PATH}
        transform="translate(350 389.5) scale(0.94)"
        fill={color ?? "currentColor"}
      />
    </Svg>
  );
}

function PaseoLockupMark({ height = 22, color }: PaseoLockupProps) {
  const fill = color ?? "currentColor";
  const width = (PASEO_LOCKUP_WIDTH * height) / PASEO_LOCKUP_HEIGHT;
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${PASEO_LOCKUP_WIDTH} ${PASEO_LOCKUP_HEIGHT}`}
      fill="none"
    >
      {/* The left ink edge is at 7, as the sidebar's alignment with its rows expects. */}
      <Path d={FULCRA_MARK_PATH} transform="translate(67 79.4) scale(0.1765)" fill={fill} />
      <SvgText x={152} y={106} fontSize={104} fontWeight="600" fill={fill}>
        Fulcra
      </SvgText>
    </Svg>
  );
}

const ThemedPaseoLogo = withUnistyles(PaseoLogoMark, foregroundColorMapping);

const ThemedPaseoLockup = withUnistyles(PaseoLockupMark, foregroundColorMapping);

export function PaseoLogo({ size = 64, color }: PaseoLogoProps) {
  if (color !== undefined) {
    return <PaseoLogoMark size={size} color={color} />;
  }
  return <ThemedPaseoLogo size={size} />;
}

export function PaseoLockup({ height = 22, color }: PaseoLockupProps) {
  if (color !== undefined) {
    return <PaseoLockupMark height={height} color={color} />;
  }
  return <ThemedPaseoLockup height={height} />;
}
