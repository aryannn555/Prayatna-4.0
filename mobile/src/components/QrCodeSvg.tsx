import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { QRCode as QRCodeType } from 'qrcode';

// Use core pure-JS module directly so React Native never loads Node/DOM renderers (pngjs/fs/canvas)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QRCodeCore = require('qrcode/lib/core/qrcode') as {
  create: (
    text: string,
    options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }
  ) => QRCodeType;
};

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

/**
 * Pure-JS SVG QR code renderer (no native dependencies, OTA-compatible).
 */
export function QrCodeSvg({
  value,
  size = 200,
  color = '#0B0D12',
  backgroundColor = '#FFFFFF',
}: QrCodeSvgProps) {
  const { pathData, moduleCount } = useMemo(() => {
    const qr = QRCodeCore.create(value || 'prayatna4', {
      errorCorrectionLevel: 'M',
    });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const parts: string[] = [];

    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (data[row * count + col]) {
          parts.push(`M${col},${row}h1v1h-1z`);
        }
      }
    }

    return { pathData: parts.join(''), moduleCount: count };
  }, [value]);

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size + 24,
          height: size + 24,
          backgroundColor,
        },
      ]}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${moduleCount} ${moduleCount}`}
      >
        <Rect
          x={0}
          y={0}
          width={moduleCount}
          height={moduleCount}
          fill={backgroundColor}
        />
        <Path d={pathData} fill={color} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
