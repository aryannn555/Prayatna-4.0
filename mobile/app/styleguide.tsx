import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import {
  colors,
  typography,
  spacing,
  radius,
  radii,
} from '@/theme';
import {
  Screen,
  Card,
  Chip,
  Button,
  Badge,
  ProgressBar,
  Row,
  Skeleton,
  SkeletonCard,
  EmptyState,
  ErrorState,
  TabBar,
  HomeIcon,
  CalendarIcon,
  BarsIcon,
  DocumentIcon,
  PinIcon,
  BellIcon,
  LockIcon,
  ChevronRightIcon,
} from '@/components';

export default function StyleguideScreen() {
  const [activeChip, setActiveChip] = useState<'all' | 'tracks' | 'rules'>('all');
  const [activeTabKey, setActiveTabKey] = useState<string>('index');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [progressVal, setProgressVal] = useState(65);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 800));
    setProgressVal((p) => (p === 65 ? 85 : 65));
    setIsRefreshing(false);
  };

  return (
    <Screen
      refreshing={isRefreshing}
      onRefresh={handleRefresh}
      hasTabBar={false}
      testID="styleguide-screen"
    >
      <View style={styles.header}>
        <Text style={typography.eyebrow}>PRAYATNA DESIGN SYSTEM</Text>
        <Text style={typography.screenTitle}>Canvas Styleguide</Text>
        <Text style={typography.caption}>
          Design tokens, components, and states matching the Canvas UI.
        </Text>
      </View>

      {/* 1. Typography */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>TYPOGRAPHY</Text>
        <Card style={styles.gap12}>
          <Text style={typography.eyebrow}>EYEBROW · 12PX · 600 UPPERCASE</Text>
          <Text style={typography.screenTitle}>Screen Title · 24px Bold</Text>
          <Text style={typography.cardTitle}>Card Title · 15px SemiBold</Text>
          <Text style={typography.body}>
            Body text in Inter 14px regular. Used for descriptive content, instructions, and messages.
          </Text>
          <Text style={typography.caption}>
            Caption text in Inter 12px muted. Used for metadata and timestamps.
          </Text>
          <View style={styles.numberRow}>
            <View>
              <Text style={typography.caption}>BIG NUMBER 32</Text>
              <Text style={typography.bigNumber}>#04</Text>
            </View>
            <View>
              <Text style={typography.caption}>BIG NUMBER 36</Text>
              <Text style={typography.bigNumberLarge}>1,250</Text>
            </View>
          </View>
        </Card>
      </View>

      {/* 2. Badges */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>BADGES</Text>
        <Card>
          <View style={styles.badgeRow}>
            <Badge label="Live" variant="success" />
            <Badge label="Pending" variant="warning" />
            <Badge label="Now" variant="accent" />
            <Badge label="Draft" variant="neutral" />
            <Badge label="Closed" variant="danger" />
          </View>
        </Card>
      </View>

      {/* 3. Chips */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>CHIPS (44PX TOUCH TARGET)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip
            label="All Tracks"
            active={activeChip === 'all'}
            onPress={() => setActiveChip('all')}
            icon={<DocumentIcon size={16} color={activeChip === 'all' ? colors.white : colors.ink} />}
          />
          <Chip
            label="Web3 & AI"
            active={activeChip === 'tracks'}
            onPress={() => setActiveChip('tracks')}
          />
          <Chip
            label="Rules & FAQ"
            active={activeChip === 'rules'}
            onPress={() => setActiveChip('rules')}
          />
        </ScrollView>
      </View>

      {/* 4. Buttons */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>BUTTONS (52PX TALL, RADIUS 14)</Text>
        <Card style={styles.gap12}>
          <Button
            title="Primary Action"
            variant="primary"
            onPress={() => {}}
          />
          <Button
            title="Secondary Action"
            variant="secondary"
            onPress={() => {}}
          />
          <Button
            title="Ghost Action"
            variant="ghost"
            onPress={() => {}}
          />
          <Button
            title="Danger Action"
            variant="danger"
            onPress={() => {}}
          />
          <Button
            title="Loading State"
            variant="primary"
            loading
          />
          <Button
            title="Disabled State"
            variant="primary"
            disabled
          />
        </Card>
      </View>

      {/* 5. Cards */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>CARD VARIANTS</Text>

        {/* Dark Hero Card */}
        <Card variant="dark" hero style={styles.mb12}>
          <View style={styles.heroHeader}>
            <Badge label="ROUND 1 LIVE" variant="accent" />
            <Text style={[typography.caption, { color: colors.darkText }]}>
              Ends in 03:42:15
            </Text>
          </View>
          <Text style={[typography.screenTitle, { color: colors.white, marginVertical: spacing[8] }]}>
            Prayatna Hackathon
          </Text>
          <Text style={[typography.body, { color: colors.darkText, marginBottom: spacing[16] }]}>
            AITR ACM Student Chapter · 500+ Builders
          </Text>
          <ProgressBar progress={progressVal} variant="dark" style={styles.mb12} />
          <View style={styles.heroFooter}>
            <Text style={[typography.caption, { color: colors.darkText }]}>
              Progress: {progressVal}%
            </Text>
            <Text style={[typography.caption, { color: colors.darkFill }]}>
              Sync Active
            </Text>
          </View>
        </Card>

        {/* Tinted Card */}
        <Card variant="tinted" style={styles.mb12}>
          <Text style={[typography.cardTitle, { color: colors.accent }]}>
            Tinted Card (Accent Soft)
          </Text>
          <Text style={[typography.body, { color: colors.ink, marginTop: spacing[4] }]}>
            Used for important announcements, callouts, and highlighted notifications.
          </Text>
        </Card>

        {/* Default White Card */}
        <Card variant="default">
          <Text style={typography.cardTitle}>Default White Card</Text>
          <Text style={[typography.body, { color: colors.muted, marginTop: spacing[4] }]}>
            White surface with 1px line border (#E6E8EE) and 16px radius.
          </Text>
        </Card>
      </View>

      {/* 6. Progress Bars */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>PROGRESS BAR (6PX TRACK)</Text>
        <Card style={styles.gap12}>
          <View>
            <Text style={typography.caption}>DEFAULT (35%)</Text>
            <ProgressBar progress={35} style={styles.mt4} />
          </View>
          <View>
            <Text style={typography.caption}>DEFAULT (80%)</Text>
            <ProgressBar progress={80} style={styles.mt4} />
          </View>
        </Card>
      </View>

      {/* 7. Rows */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>ROWS</Text>
        <Card>
          <Row
            title="Team Registration"
            subtitle="Registered with team CyberKnight"
            showDivider
            trailing={<Badge label="Verified" variant="success" />}
          />
          <Row
            title="Hackathon Venue"
            subtitle="Lab 4, Computer Center"
            leading={<PinIcon size={20} color={colors.accent} />}
            showDivider
            trailing={<ChevronRightIcon size={18} />}
          />
          <Row
            title="Next Milestone"
            subtitle="Mentoring Round starts at 02:00 PM"
            leading={<CalendarIcon size={20} color={colors.accent} />}
            trailing={<Badge label="NOW" variant="accent" />}
          />
        </Card>
      </View>

      {/* 8. Stroke SVG Icons */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>STROKE SVG ICONS (1.8 WIDTH, ROUND CAPS)</Text>
        <Card>
          <View style={styles.iconGrid}>
            <View style={styles.iconCell}>
              <HomeIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Home</Text>
            </View>
            <View style={styles.iconCell}>
              <CalendarIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Calendar</Text>
            </View>
            <View style={styles.iconCell}>
              <BarsIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Bars</Text>
            </View>
            <View style={styles.iconCell}>
              <DocumentIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Document</Text>
            </View>
            <View style={styles.iconCell}>
              <PinIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Pin</Text>
            </View>
            <View style={styles.iconCell}>
              <BellIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Bell</Text>
            </View>
            <View style={styles.iconCell}>
              <LockIcon size={24} color={colors.ink} />
              <Text style={styles.iconLabel}>Lock</Text>
            </View>
          </View>
        </Card>
      </View>

      {/* 9. Skeletons */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>SKELETON SHIMMERING STATES</Text>
        <SkeletonCard />
        <Card style={styles.gap12}>
          <Skeleton width="40%" height={20} borderRadius={radii.small} />
          <Skeleton width="100%" height={14} />
          <Skeleton width="75%" height={14} />
        </Card>
      </View>

      {/* 10. Empty & Error States */}
      <View style={styles.section}>
        <Text style={typography.sectionLabel}>EMPTY & ERROR STATES</Text>
        <Card style={styles.mb12}>
          <EmptyState
            title="No Submissions Yet"
            description="When your team submits project milestones or GitHub repositories, they will appear here."
            actionTitle="Submit Project"
            onAction={() => {}}
          />
        </Card>
        <Card>
          <ErrorState
            title="Unable to Sync Data"
            message="Could not reach the Supabase backend. Please check your network connection."
            onRetry={() => {}}
            retryLabel="Retry Sync"
          />
        </Card>
      </View>

      {/* 11. TabBar Preview */}
      <View style={[styles.section, styles.mb24]}>
        <Text style={typography.sectionLabel}>TABBAR (84PX TALL, 5 TABS)</Text>
        <Card style={styles.tabBarCard}>
          <View style={styles.tabBarContainer}>
            <TabBar
              activeTabKey={activeTabKey}
              onSelectTab={(key) => setActiveTabKey(key)}
              style={styles.relativeTabBar}
            />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing[20],
  },
  section: {
    marginBottom: spacing[24],
  },
  gap12: {
    gap: spacing[12],
  },
  mb12: {
    marginBottom: spacing[12],
  },
  mb24: {
    marginBottom: spacing[24],
  },
  mt4: {
    marginTop: spacing[4],
  },
  numberRow: {
    flexDirection: 'row',
    gap: spacing[24],
    marginTop: spacing[8],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[8],
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing[8],
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing[16],
  },
  iconCell: {
    alignItems: 'center',
    width: '22%',
  },
  iconLabel: {
    ...typography.caption,
    marginTop: spacing[4],
    fontSize: 11,
  },
  tabBarCard: {
    padding: 0,
    overflow: 'hidden',
    borderRadius: radius.card,
  },
  tabBarContainer: {
    height: 90,
    backgroundColor: colors.card,
  },
  relativeTabBar: {
    position: 'relative',
    bottom: 0,
    height: 84,
  },
});
