import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, {
  Path,
  Circle,
  Line,
  G,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography, layout, fontFamilies } from '@/theme';
import { Badge } from '@/components';
import type { BusStop } from '../api/useBuses';
import {
  projectCoordinates,
  buildSmoothRoutePath,
  type ProjectedPoint,
} from '../utils/projection';

export interface RouteMapProps {
  stops: BusStop[];
  testID?: string;
}

/**
 * Vector Circuit-style Shuttle Route Map inspired by F1 track diagrams:
 * glowing speed-red vector route over deep dark canvas with tactile stop nodes.
 */
export function RouteMap({ stops, testID }: RouteMapProps) {
  const [dimensions, setDimensions] = useState({ width: 320, height: 196 });
  const [selectedStopIndex, setSelectedStopIndex] = useState<number | null>(null);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setDimensions({ width: Math.round(width), height: Math.round(height) });
    }
  };

  const projectedStops: ProjectedPoint[] = useMemo(() => {
    return projectCoordinates(
      stops.map((s) => ({ latitude: s.latitude, longitude: s.longitude })),
      {
        width: dimensions.width,
        height: dimensions.height,
        padding: 32,
      }
    );
  }, [stops, dimensions]);

  const routePath = useMemo(() => {
    return buildSmoothRoutePath(projectedStops);
  }, [projectedStops]);

  const handleStopPress = (index: number) => {
    void Haptics.selectionAsync();
    setSelectedStopIndex((prev) => (prev === index ? null : index));
  };

  const activeStop = selectedStopIndex !== null ? stops[selectedStopIndex] : null;
  const activePoint = selectedStopIndex !== null ? projectedStops[selectedStopIndex] : null;

  return (
    <View style={styles.cardContainer} onLayout={handleLayout} testID={testID}>
      {/* Top Overlay: Circuit Map header & offline status */}
      <View style={styles.topOverlay}>
        <View style={styles.routeHeader}>
          <Text style={styles.mapLabel}>CIRCUIT TRACK</Text>
        </View>
        <Badge label="Works offline" variant="neutral" testID="offline-badge" />
      </View>

      {/* SVG Map Canvas */}
      <Svg width={dimensions.width} height={dimensions.height} style={styles.svg}>
        {/* Subtle Telemetry Grid Lines */}
        <G opacity={0.18}>
          <Line x1={0} y1={dimensions.height * 0.32} x2={dimensions.width} y2={dimensions.height * 0.32} stroke={colors.muted} strokeWidth={1} strokeDasharray="4 6" />
          <Line x1={0} y1={dimensions.height * 0.7} x2={dimensions.width} y2={dimensions.height * 0.7} stroke={colors.muted} strokeWidth={1} strokeDasharray="4 6" />
          <Line x1={dimensions.width * 0.25} y1={0} x2={dimensions.width * 0.25} y2={dimensions.height} stroke={colors.muted} strokeWidth={1} strokeDasharray="4 6" />
          <Line x1={dimensions.width * 0.75} y1={0} x2={dimensions.width * 0.75} y2={dimensions.height} stroke={colors.muted} strokeWidth={1} strokeDasharray="4 6" />
        </G>

        {/* Outer Soft Crimson Aura Track */}
        {routePath ? (
          <Path
            d={routePath}
            fill="none"
            stroke="rgba(255, 24, 1, 0.26)"
            strokeWidth={8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Primary Sharp F1 Racing Red Circuit Path */}
        {routePath ? (
          <Path
            d={routePath}
            fill="none"
            stroke={colors.accent}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Stops along the route */}
        {projectedStops.map((point, index) => {
          const isFirst = index === 0;
          const isLast = index === projectedStops.length - 1;
          const isSelected = selectedStopIndex === index;

          if (isLast) {
            return (
              <G key={`stop-${index}`}>
                <Circle
                  cx={point.x}
                  cy={point.y}
                  r={isSelected ? 12 : 10}
                  fill="rgba(255, 24, 1, 0.28)"
                />
                <Circle cx={point.x} cy={point.y} r={isSelected ? 7.5 : 6.5} fill={colors.accent} />
                <Circle cx={point.x} cy={point.y} r={2.5} fill={colors.white} />
              </G>
            );
          }

          return (
            <G key={`stop-${index}`}>
              {isSelected && (
                <Circle
                  cx={point.x}
                  cy={point.y}
                  r={11}
                  fill="rgba(255, 24, 1, 0.28)"
                />
              )}
              <Circle
                cx={point.x}
                cy={point.y}
                r={isFirst ? (isSelected ? 7.5 : 6) : (isSelected ? 6.5 : 4.5)}
                fill={isFirst ? colors.accent : colors.bg}
                stroke={isFirst ? colors.white : colors.accent}
                strokeWidth={isFirst ? 2 : 2}
              />
            </G>
          );
        })}
      </Svg>

      {/* Accessible Hit Targets for Stops */}
      {projectedStops.map((point, index) => (
        <TouchableOpacity
          key={`touch-stop-${index}`}
          onPress={() => handleStopPress(index)}
          style={[
            styles.touchStop,
            {
              left: point.x - layout.minTouchTarget / 2,
              top: point.y - layout.minTouchTarget / 2,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Stop ${index + 1}: ${stops[index]?.name ?? ''}`}
          testID={`map-stop-${index}`}
        />
      ))}

      {/* Interactive Tooltip Callout when Stop is tapped */}
      {activeStop && activePoint ? (
        <View
          style={[
            styles.tooltipCallout,
            {
              left: Math.max(12, Math.min(dimensions.width - 160, activePoint.x - 70)),
              top: activePoint.y > dimensions.height / 2 ? activePoint.y - 48 : activePoint.y + 12,
            },
          ]}
          pointerEvents="none"
        >
          <Text style={styles.tooltipName} numberOfLines={1}>
            {activeStop.name}
          </Text>
          {activeStop.departs_at ? (
            <Text style={styles.tooltipTime}>Departs {activeStop.departs_at.slice(0, 5)}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: 'rgba(22, 16, 22, 0.85)',
    borderRadius: radius.hero,
    borderWidth: 1,
    borderColor: 'rgba(255, 24, 1, 0.22)',
    overflow: 'hidden',
    position: 'relative',
    height: 196,
    marginBottom: spacing[16],
  },
  topOverlay: {
    position: 'absolute',
    top: spacing[12],
    left: spacing[12],
    right: spacing[12],
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  routeHeader: {
    backgroundColor: 'rgba(14, 16, 22, 0.78)',
    paddingHorizontal: spacing[10],
    paddingVertical: spacing[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  mapLabel: {
    fontFamily: fontFamilies.semiBold,
    color: colors.darkText,
    fontSize: 10,
    letterSpacing: 1,
  },
  svg: {
    width: '100%',
    height: '100%',
  },
  touchStop: {
    position: 'absolute',
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    zIndex: 5,
  },
  tooltipCallout: {
    position: 'absolute',
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: spacing[10],
    paddingVertical: spacing[4],
    borderRadius: radius.small,
    maxWidth: 160,
    zIndex: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  tooltipName: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '600',
  },
  tooltipTime: {
    ...typography.caption,
    color: colors.accent,
    fontSize: 10,
    marginTop: 2,
  },
});
