import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../src/theme/tokens';
import { typography } from '../src/theme/typography';
import { Screen } from '../src/components/Screen';
import { CurvedTabs } from '../src/components/CurvedTabs';
import { ChevronRightIcon } from '../src/components/icons';
import { QrCodeSvg } from '../src/components/QrCodeSvg';
import { useSession } from '../src/features/auth';
import {
  useMealSlots,
  useMyMealClaims,
  useTeamRestingStatus,
  type MealSlotItem,
} from '../src/features/passes/api/usePasses';

type PassTab = 'meals' | 'resting';

export default function PassesScreen() {
  const router = useRouter();
  const { user } = useSession();
  const [activeTab, setActiveTab] = useState<PassTab>('meals');

  const mealSlotsQuery = useMealSlots();
  const mealClaimsQuery = useMyMealClaims();
  const restingQuery = useTeamRestingStatus();

  const userId = user?.id;
  const qrPayload = useMemo(() => {
    if (!userId) return '';
    return JSON.stringify({ app: 'prayatna4', uid: userId });
  }, [userId]);

  const claimsBySlot = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of mealClaimsQuery.data ?? []) {
      map.set(c.meal_slot_id, c.claimed_at);
    }
    return map;
  }, [mealClaimsQuery.data]);

  const groupedMeals = useMemo(() => {
    const map = new Map<number, MealSlotItem[]>();
    for (const slot of mealSlotsQuery.data ?? []) {
      const list = map.get(slot.day) ?? [];
      list.push(slot);
      map.set(slot.day, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [mealSlotsQuery.data]);

  const isRefreshing =
    mealSlotsQuery.isRefetching ||
    mealClaimsQuery.isRefetching ||
    restingQuery.isRefetching;

  function handleRefresh() {
    void mealSlotsQuery.refetch();
    void mealClaimsQuery.refetch();
    void restingQuery.refetch();
  }

  const resting = restingQuery.data;
  const slotsAvailable = resting
    ? Math.max(0, resting.maxResting - resting.activeRestingCount)
    : 0;
  const isEntryBlocked =
    resting &&
    !resting.isMeResting &&
    resting.activeRestingCount >= resting.maxResting;

  return (
    <Screen
      hasTabBar={false}
      refreshing={isRefreshing}
      onRefresh={handleRefresh}
      testID="passes-screen"
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <View style={styles.rotatedChevron}>
            <ChevronRightIcon size={20} color={colors.white} />
          </View>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={typography.captionMedium}>DRIVER PASSES</Text>
          <Text style={styles.headerTitle}>Pit Fuel & Rest</Text>
        </View>
      </View>

      <CurvedTabs
        tabs={[
          { key: 'meals', label: 'Meal Passes' },
          { key: 'resting', label: 'Resting Room' },
        ]}
        activeKey={activeTab}
        onSelect={(k) => setActiveTab(k as PassTab)}
        style={styles.tabs}
      />

      <View style={styles.content}>
        {/* Driver QR Card */}
        <View style={styles.qrCard}>
          <View style={styles.qrBadgeRow}>
            <View style={styles.qrPill}>
              <View style={styles.qrDot} />
              <Text style={styles.qrPillText}>
                {activeTab === 'meals'
                  ? 'SHOW AT FOOD COUNTER'
                  : resting?.isMeResting
                  ? 'SCAN AT EXIT TO FREE SLOT'
                  : 'SCAN AT RESTING ROOM'}
              </Text>
            </View>
          </View>

          <QrCodeSvg value={qrPayload} size={184} />

          <Text style={styles.driverName}>
            {(user?.user_metadata?.full_name as string | undefined) ||
              user?.email ||
              'Driver'}
          </Text>
          <Text style={styles.driverSub}>
            {resting?.teamName
              ? `${resting.teamName}${
                  resting.teamRoom ? ` · ${resting.teamRoom}` : ''
                }`
              : 'Prayatna 4.0 Participant'}
          </Text>
        </View>

        {activeTab === 'meals' ? (
          <View style={styles.section}>
            <Text style={typography.sectionLabel}>ACTIVE MEAL SLOTS</Text>
            <Text style={styles.sectionHint}>
              Only enabled meals for each hackathon day appear here.
            </Text>

            {mealSlotsQuery.isLoading ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Loading meal schedule...</Text>
              </View>
            ) : groupedMeals.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No meal slots are active right now.
                </Text>
              </View>
            ) : (
              groupedMeals.map(([day, slots]) => (
                <View key={day} style={styles.dayGroup}>
                  <Text style={styles.dayHeading}>DAY {day}</Text>
                  <View style={styles.mealList}>
                    {slots.map((slot) => {
                      const claimedAt = claimsBySlot.get(slot.id);
                      const isClaimed = Boolean(claimedAt);
                      return (
                        <View
                          key={slot.id}
                          style={[
                            styles.mealRow,
                            isClaimed && styles.mealRowClaimed,
                          ]}
                        >
                          <View style={styles.mealLeft}>
                            <View
                              style={[
                                styles.mealIconWrap,
                                isClaimed && styles.mealIconWrapClaimed,
                              ]}
                            >
                              <View
                                style={[
                                  styles.statusDot,
                                  {
                                    backgroundColor: isClaimed
                                      ? colors.success
                                      : colors.accent,
                                  },
                                ]}
                              />
                            </View>
                            <View>
                              <Text style={styles.mealLabel}>{slot.label}</Text>
                              <Text style={styles.mealMeta}>
                                {isClaimed
                                  ? `Claimed at ${new Date(
                                      claimedAt!
                                    ).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}`
                                  : 'Ready for QR scan'}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.statusPill,
                              isClaimed
                                ? styles.statusPillClaimed
                                : styles.statusPillReady,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                isClaimed
                                  ? styles.statusPillTextClaimed
                                  : styles.statusPillTextReady,
                              ]}
                            >
                              {isClaimed ? 'CLAIMED' : 'READY'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={typography.sectionLabel}>2-AT-TABLE RULE</Text>
            <Text style={styles.sectionHint}>
              At least 2 teammates must remain at the table/lab. A volunteer
              scans your QR on entry and exit.
            </Text>

            {restingQuery.isLoading ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  Loading team resting quota...
                </Text>
              </View>
            ) : !resting?.hasTeam ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  You are not assigned to a team yet.
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.quotaCard}>
                  <View style={styles.quotaTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quotaTitle}>
                        {resting.isMeResting
                          ? 'YOU ARE IN RESTING ROOM'
                          : isEntryBlocked
                          ? 'TEAM QUOTA FULL'
                          : 'RESTING SLOT AVAILABLE'}
                      </Text>
                      <Text style={styles.quotaSubtitle}>
                        {resting.activeRestingCount} of {resting.maxResting}{' '}
                        resting ·{' '}
                        {Math.max(
                          0,
                          resting.teamSize - resting.activeRestingCount
                        )}{' '}
                        at table
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.quotaBadge,
                        resting.isMeResting
                          ? styles.quotaBadgeActive
                          : isEntryBlocked
                          ? styles.quotaBadgeBlocked
                          : styles.quotaBadgeOpen,
                      ]}
                    >
                      <Text style={styles.quotaBadgeText}>
                        {resting.isMeResting
                          ? 'INSIDE'
                          : `${slotsAvailable} FREE`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.slotBars}>
                    {Array.from({
                      length: Math.max(1, resting.maxResting),
                    }).map((_, idx) => {
                      const filled = idx < resting.activeRestingCount;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.slotBar,
                            filled ? styles.slotBarFilled : styles.slotBarEmpty,
                          ]}
                        />
                      );
                    })}
                  </View>
                </View>

                <Text style={[typography.sectionLabel, { marginTop: 16 }]}>
                  TEAMMATES ({resting.teamSize})
                </Text>
                <View style={styles.mealList}>
                  {resting.members.map((m) => (
                    <View key={m.id} style={styles.mealRow}>
                      <View style={styles.mealLeft}>
                        <View
                          style={[
                            styles.mealIconWrap,
                            m.isResting
                              ? styles.restingIconWrap
                              : styles.mealIconWrapClaimed,
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              {
                                backgroundColor: m.isResting
                                  ? colors.warning
                                  : colors.success,
                              },
                            ]}
                          />
                        </View>
                        <View>
                          <Text style={styles.mealLabel}>{m.fullName}</Text>
                          <Text style={styles.mealMeta}>
                            {m.isResting
                              ? `In Resting Room since ${new Date(
                                  m.admittedAt!
                                ).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}`
                              : 'At table / lab'}
                          </Text>
                        </View>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          m.isResting
                            ? styles.statusPillResting
                            : styles.statusPillTable,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            m.isResting
                              ? styles.statusPillTextResting
                              : styles.statusPillTextClaimed,
                          ]}
                        >
                          {m.isResting ? 'RESTING' : 'AT TABLE'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 10,
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotatedChevron: {
    transform: [{ rotate: '180deg' }],
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.white,
    marginTop: 2,
  },
  tabs: {
    marginTop: 4,
    marginHorizontal: -16,
  },
  content: {
    paddingTop: 16,
    paddingBottom: 40,
  },
  qrCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginBottom: 22,
  },
  qrBadgeRow: {
    marginBottom: 14,
  },
  qrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  qrDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  qrPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.white,
  },
  driverName: {
    ...typography.h3,
    color: colors.white,
    marginTop: 14,
    textAlign: 'center',
  },
  driverSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 3,
    textAlign: 'center',
  },
  section: {
    gap: 8,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 6,
  },
  dayGroup: {
    marginTop: 8,
  },
  dayHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.accent,
    marginBottom: 8,
  },
  mealList: {
    gap: 10,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  mealRowClaimed: {
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  mealLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  mealIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealIconWrapClaimed: {
    backgroundColor: colors.successSoft,
  },
  restingIconWrap: {
    backgroundColor: colors.warningSoft,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  mealLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  mealMeta: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillReady: {
    backgroundColor: colors.accentSoft,
  },
  statusPillClaimed: {
    backgroundColor: colors.successSoft,
  },
  statusPillTable: {
    backgroundColor: colors.successSoft,
  },
  statusPillResting: {
    backgroundColor: colors.warningSoft,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statusPillTextReady: {
    color: colors.accent,
  },
  statusPillTextClaimed: {
    color: colors.success,
  },
  statusPillTextResting: {
    color: colors.warning,
  },
  quotaCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  quotaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  quotaTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.white,
  },
  quotaSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  quotaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  quotaBadgeOpen: {
    backgroundColor: colors.successSoft,
  },
  quotaBadgeActive: {
    backgroundColor: colors.warningSoft,
  },
  quotaBadgeBlocked: {
    backgroundColor: colors.dangerSoft,
  },
  quotaBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: colors.white,
  },
  slotBars: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  slotBar: {
    flex: 1,
    height: 6,
    borderRadius: 999,
  },
  slotBarFilled: {
    backgroundColor: colors.warning,
  },
  slotBarEmpty: {
    backgroundColor: colors.cardElevated,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
});
