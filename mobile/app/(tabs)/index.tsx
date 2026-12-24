import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, layout, fontFamilies } from '@/theme';
import {
  Screen,
  Card,
  Badge,
  Button,
  CurvedTabs,
  ProgressBar,
  Row,
  SkeletonCard,
  ErrorState,
  BellIcon,
  PinIcon,
  LockIcon,
  ChevronRightIcon,
  UserIcon,
  ProfileSheet,
  NotificationPromptModal,
  CrimsonDivider,
} from '@/components';
import { useSession } from '@/features/auth';
import { useEvents, useNow } from '@/features/schedule';
import { useAnnouncements, useUnreadAnnouncements } from '@/features/announcements/api/useAnnouncements';
import { useProblemTeaser } from '@/features/problems/api/useProblemTeaser';
import { supabase } from '@/lib/supabase';
import { useIsOffline } from '@/lib/useIsOffline';
import { hasDismissedNotificationPrompt } from '@/lib/notifications';
import { parseSeatingLocation, type SeatingLocation } from '@/lib/seating';
import {
  getNowAndNext,
  formatTimeRange,
  formatTime24,
  formatHumanDuration,
  formatCountdownClock,
  formatTimeAgo,
} from '@/lib/time';

interface ProfileDetails {
  fullName: string;
  email: string;
  teamName: string | null;
  teamTrack: string | null;
  seating: SeatingLocation | null;
  busName: string | null;
  role: string;
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, role, signOut } = useSession();
  const now = useNow(1_000); // 1-second tick for live countdown clock accuracy
  const isOffline = useIsOffline();

  // Queries
  const {
    data: events,
    isLoading: eventsLoading,
    isError: eventsError,
    refetch: refetchEvents,
    isRefetching: eventsRefetching,
  } = useEvents();

  const {
    data: announcements,
    isLoading: annLoading,
    refetch: refetchAnn,
  } = useAnnouncements();

  const { data: teaser, isLoading: teaserLoading } = useProblemTeaser();
  const { hasUnread } = useUnreadAnnouncements(announcements);

  // Modals & Home Sub-tab state
  const [homeTab, setHomeTab] = useState<'overview' | 'garage' | 'radio'>('overview');
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [profileData, setProfileData] = useState<ProfileDetails | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Fetch full profile details
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadProfile() {
      try {
        setLoadingProfile(true);
        const { data } = await supabase
          .from('profiles')
          .select(`
            full_name,
            email,
            role,
            teams (id, name, room, track),
            buses (name)
          `)
          .eq('id', user?.id ?? '')
          .single();

        if (mounted && data) {
          const teamInfo = data.teams as unknown as {
            name?: string;
            room?: string;
            track?: string;
          } | null;
          const busInfo = data.buses as unknown as { name?: string } | null;
          const seating = parseSeatingLocation(teamInfo?.room);

          setProfileData({
            fullName: data.full_name || user?.user_metadata?.full_name || 'Participant',
            email: data.email || user?.email || '',
            teamName: teamInfo?.name || null,
            teamTrack: teamInfo?.track || null,
            seating,
            busName: busInfo?.name || null,
            role: data.role || role || 'participant',
          });
        }
      } finally {
        if (mounted) setLoadingProfile(false);
      }
    }

    void loadProfile();
    return () => {
      mounted = false;
    };
  }, [user, role]);

  // Pre-permission notification prompt check on first login
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function checkPermissionPrompt() {
      const dismissed = await hasDismissedNotificationPrompt();
      if (mounted && !dismissed) {
        setNotifModalVisible(true);
      }
    }

    void checkPermissionPrompt();
    return () => {
      mounted = false;
    };
  }, [user]);

  const handleRefresh = async () => {
    await Promise.all([refetchEvents(), refetchAnn()]);
  };

  // Timeline calculation
  const timeline = getNowAndNext(events ?? [], now);

  // Problem statement countdown
  let teaserCountdown = '';
  let teaserUnlockTime = '';
  if (teaser?.revealAt) {
    const diffSec = Math.max(0, Math.floor((new Date(teaser.revealAt).getTime() - now.getTime()) / 1000));
    teaserCountdown = formatCountdownClock(diffSec);
    teaserUnlockTime = formatTime24(teaser.revealAt);
  }

  const latestAnnouncement = announcements && announcements.length > 0 ? announcements[0] : null;
  const firstName = profileData?.fullName?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'Builder';

  return (
    <Screen
      refreshing={eventsRefetching}
      onRefresh={handleRefresh}
      testID="home-screen"
    >
      {/* Offline Saved Data Banner */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Showing saved data</Text>
        </View>
      )}

      {/* Header ("Prayatna 4.0" Motorsport Split Title) */}
      <View style={styles.topHeader}>
        <View style={styles.headerInfo}>
          <View style={styles.brandTitleRow}>
            <Text style={styles.brandTitle}>Prayatna</Text>
            <Text style={styles.brandYear}>4.0</Text>
          </View>
          <Text style={styles.driverGreeting}>Driver // {firstName}</Text>
        </View>

        <View style={styles.headerActions}>
          {/* Bell Button (44px) with Unread Dot */}
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/announcements')}
            accessibilityRole="button"
            accessibilityLabel="Open announcements"
          >
            <BellIcon size={20} color={colors.white} />
            {hasUnread && <View style={styles.unreadDot} />}
          </TouchableOpacity>

          {/* User Profile Button (44px) */}
          <TouchableOpacity
            style={[styles.headerButton, styles.profileButton]}
            onPress={() => setProfileModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open user profile and settings"
          >
            <UserIcon size={19} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      <CurvedTabs
        tabs={[
          { key: 'overview', label: 'Overview' },
          { key: 'garage', label: 'Garage' },
          { key: 'radio', label: 'Radio' },
        ]}
        activeKey={homeTab}
        onSelect={(key) => setHomeTab(key as 'overview' | 'garage' | 'radio')}
        style={styles.homeSubTabs}
        testID="home-curved-tabs"
      />

      {/* TEAM & LAB SEATING CARD (Visible on Overview & Garage) */}
      {(homeTab === 'overview' || homeTab === 'garage') && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={typography.sectionLabel}>PIT GARAGE & SEATING</Text>
            <TouchableOpacity onPress={() => setProfileModalVisible(true)}>
              <Text style={[typography.captionMedium, { color: colors.accent }]}>
                Profile ›
              </Text>
            </TouchableOpacity>
          </View>

          <Card onPress={() => setProfileModalVisible(true)}>
            <View style={styles.teamCardHeader}>
              <View style={styles.teamTitleBlock}>
                <Text style={styles.teamNameText} numberOfLines={1}>
                  {profileData?.teamName || 'Assignment Pending'}
                </Text>
                {profileData?.teamTrack && (
                  <Badge label={profileData.teamTrack} variant="accent" />
                )}
              </View>
              <ChevronRightIcon size={18} color={colors.muted} />
            </View>

            {profileData?.seating ? (
              <View style={styles.homeSeatingGrid}>
                <View style={styles.homeSeatingBox}>
                  <Text style={styles.homeSeatingLabel}>LAB NO.</Text>
                  <Text style={styles.homeSeatingValue} numberOfLines={1} adjustsFontSizeToFit>
                    {profileData.seating.labNo}
                  </Text>
                </View>
                <View style={styles.homeSeatingDivider} />
                <View style={styles.homeSeatingBox}>
                  <Text style={styles.homeSeatingLabel}>FLOOR</Text>
                  <Text style={styles.homeSeatingValue} numberOfLines={1} adjustsFontSizeToFit>
                    {profileData.seating.floor}
                  </Text>
                </View>
                <View style={styles.homeSeatingDivider} />
                <View style={styles.homeSeatingBox}>
                  <Text style={styles.homeSeatingLabel}>BLOCK</Text>
                  <Text style={styles.homeSeatingValue} numberOfLines={1} adjustsFontSizeToFit>
                    {profileData.seating.block}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[typography.caption, { color: colors.muted, marginTop: spacing[8] }]}>
                Lab seating will be assigned by event coordinators shortly.
              </Text>
            )}

            {homeTab === 'garage' && (
              <View style={styles.garageExtras}>
                <CrimsonDivider style={styles.garageRule} />
                <View style={styles.garageMetaRow}>
                  <Text style={typography.caption}>Campus Shuttle</Text>
                  <Text style={typography.bodyMedium}>{profileData?.busName || 'Self Commute'}</Text>
                </View>
                <View style={styles.garageMetaRow}>
                  <Text style={typography.caption}>Driver Account</Text>
                  <Text style={typography.captionMedium}>{profileData?.email || ''}</Text>
                </View>
                <Button
                  title="Manage Account & Password"
                  variant="secondary"
                  onPress={() => setProfileModalVisible(true)}
                  icon={<LockIcon size={16} color={colors.accent} />}
                  style={styles.garageActionBtn}
                />
              </View>
            )}
          </Card>

          <Card
            variant="tinted"
            onPress={() => router.push('/passes')}
            style={{ marginTop: spacing[10] }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[12] }}>
              <View style={{ flex: 1 }}>
                <Badge label="QR PASSES" variant="accent" />
                <Text style={[typography.cardTitle, { marginTop: spacing[8] }]}>
                  Pit Fuel & Resting Room
                </Text>
                <Text style={[typography.caption, { color: colors.muted, marginTop: spacing[4] }]}>
                  Show your QR for meals & 2-at-table resting room entry
                </Text>
              </View>
              <ChevronRightIcon size={18} color={colors.accent} />
            </View>
          </Card>
        </View>
      )}

      {/* RADIO SUB-TAB: RECENT FEED PREVIEW */}
      {homeTab === 'radio' && !annLoading && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={typography.sectionLabel}>RACE CONTROL STREAM</Text>
            <TouchableOpacity onPress={() => router.push('/announcements')}>
              <Text style={[typography.captionMedium, { color: colors.accent }]}>
                Full Feed ›
              </Text>
            </TouchableOpacity>
          </View>
          {announcements && announcements.length > 0 ? (
            <View style={styles.radioList}>
              {announcements.slice(0, 4).map((ann) => (
                <Card
                  key={ann.id}
                  variant={ann.pinned ? 'tinted' : 'default'}
                  onPress={() => router.push('/announcements')}
                >
                  <View style={styles.annHeaderRow}>
                    <Text style={typography.caption}>{formatTimeAgo(ann.created_at)}</Text>
                    {ann.pinned && <Badge label="PINNED" variant="accent" />}
                  </View>
                  <Text style={[typography.cardTitle, styles.annTitle]} numberOfLines={1}>
                    {ann.title}
                  </Text>
                  <Text style={[typography.body, styles.annSnippet]} numberOfLines={2}>
                    {ann.body}
                  </Text>
                </Card>
              ))}
            </View>
          ) : (
            <Card>
              <Text style={[typography.body, { color: colors.muted }]}>
                No race control radio messages yet.
              </Text>
            </Card>
          )}
        </View>
      )}

      {/* Events Error State */}
      {eventsError && (
        <ErrorState
          title="Could not load schedule"
          message="Failed to sync event schedule. Pull down to retry."
          onRetry={refetchEvents}
          style={styles.mb20}
        />
      )}

      {/* Loading Skeletons */}
      {eventsLoading && (
        <View style={styles.loadingContainer}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      )}

      {!eventsLoading && !eventsError && homeTab === 'overview' && (
        <>
          {/* HERO DARK CARD: HAPPENING NOW / STARTS IN / CLOSING */}
          {timeline.current ? (
            <Card variant="dark" hero style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <View style={styles.liveIndicatorRow}>
                  <View style={styles.livePulseDot} />
                  <Badge label="HAPPENING NOW" variant="success" />
                </View>
                {timeline.current.location && (
                  <View style={styles.locationRow}>
                    <PinIcon size={14} color={colors.darkText} />
                    <Text style={styles.heroLocation} numberOfLines={1}>
                      {timeline.current.location}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={[typography.screenTitle, styles.heroTitle]}>
                {timeline.current.title}
              </Text>

              <Text style={styles.heroTimeRange}>
                {formatTimeRange(timeline.current.starts_at, timeline.current.ends_at)}
              </Text>

              <ProgressBar
                progress={timeline.progress}
                variant="dark"
                style={styles.heroProgress}
              />

              <View style={styles.heroFooter}>
                <Text style={styles.heroFooterText}>
                  Ends in {formatHumanDuration(timeline.minutesLeft)}
                </Text>
                <Text style={styles.heroFooterPercentage}>
                  {timeline.progress}%
                </Text>
              </View>
            </Card>
          ) : timeline.next.length > 0 ? (
            <Card variant="dark" hero style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Badge label="STARTS IN" variant="warning" />
                {timeline.next[0].location && (
                  <View style={styles.locationRow}>
                    <PinIcon size={14} color={colors.darkText} />
                    <Text style={styles.heroLocation} numberOfLines={1}>
                      {timeline.next[0].location}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={[typography.screenTitle, styles.heroTitle]}>
                {timeline.next[0].title}
              </Text>

              <Text style={styles.heroTimeRange}>
                {formatTimeRange(timeline.next[0].starts_at, timeline.next[0].ends_at)}
              </Text>

              <View style={styles.heroStartsInBanner}>
                <Text style={styles.heroStartsInText}>
                  Lights out in {formatHumanDuration(timeline.startsInMinutes || 0)}
                </Text>
              </View>
            </Card>
          ) : (
            <Card variant="dark" hero style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Badge label="CHECKERED FLAG" variant="neutral" />
              </View>
              <Text style={[typography.screenTitle, styles.heroTitle]}>
                See you at the closing ceremony
              </Text>
              <Text style={styles.heroSubtitle}>
                All competition rounds have finished. Thank you for building with us!
              </Text>
            </Card>
          )}

          {/* UP NEXT CARD */}
          {timeline.next.length > 0 && (
            <View style={styles.section}>
              <Text style={[typography.sectionLabel, styles.sectionTitleSpacing]}>UP NEXT</Text>
              <Card style={styles.upNextCard}>
                {timeline.next.slice(0, 2).map((ev, index) => (
                  <Row
                    key={ev.id}
                    title={ev.title}
                    subtitle={`${formatTimeRange(ev.starts_at, ev.ends_at)}${ev.location ? ` · ${ev.location}` : ''}`}
                    showDivider={index === 0 && timeline.next.length > 1}
                    trailing={<ChevronRightIcon size={18} color={colors.muted} />}
                    onPress={() => router.navigate('/(tabs)/schedule')}
                  />
                ))}
              </Card>
            </View>
          )}
        </>
      )}

      {/* PROBLEM STATEMENTS TEASER CARD (TINTED) */}
      {!teaserLoading && homeTab === 'overview' && (
        <View style={styles.section}>
          <Text style={[typography.sectionLabel, styles.sectionTitleSpacing]}>PROBLEM STATEMENTS</Text>
          <Card
            variant="tinted"
            onPress={() => {
              if (!teaser?.isLocked) {
                router.navigate('/(tabs)/problems');
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={teaser?.isLocked ? 'Problem statements locked' : 'View problem statements'}
          >
            <View style={styles.teaserRow}>
              <View style={styles.teaserContent}>
                {teaser?.isLocked ? (
                  <>
                    <View style={styles.teaserBadgeRow}>
                      <Badge label="LOCKED" variant="warning" />
                      <Text style={styles.teaserUnlockAt}>
                        Unlocks at {teaserUnlockTime || '11:00'}
                      </Text>
                    </View>
                    <Text style={styles.teaserCountdown}>
                      {teaserCountdown || '00:00:00'}
                    </Text>
                  </>
                ) : (
                  <>
                    <View style={styles.teaserBadgeRow}>
                      <Badge label="NOW LIVE" variant="success" />
                    </View>
                    <Text style={styles.teaserLiveTitle}>
                      Statements are live
                    </Text>
                    <Text style={typography.caption}>
                      Explore competition tracks, specs, and submission guidelines.
                    </Text>
                  </>
                )}
              </View>
              <View style={styles.viewPill}>
                <Text style={styles.viewPillText}>{teaser?.isLocked ? 'Locked' : 'Explore'}</Text>
                <ChevronRightIcon size={14} color={colors.white} />
              </View>
            </View>
          </Card>
        </View>
      )}

      {/* LATEST ANNOUNCEMENT CARD */}
      {!annLoading && latestAnnouncement && homeTab === 'overview' && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={typography.sectionLabel}>RACE CONTROL</Text>
            <TouchableOpacity onPress={() => router.push('/announcements')}>
              <Text style={[typography.captionMedium, { color: colors.accent }]}>
                View all ›
              </Text>
            </TouchableOpacity>
          </View>

          <Card
            onPress={() => router.push('/announcements')}
            accessibilityRole="button"
            accessibilityLabel="Open latest announcement"
          >
            <View style={styles.annHeaderRow}>
              <Text style={typography.caption}>
                {formatTimeAgo(latestAnnouncement.created_at)}
              </Text>
              {latestAnnouncement.pinned && (
                <Badge label="PINNED" variant="accent" />
              )}
            </View>
            <Text style={[typography.cardTitle, styles.annTitle]} numberOfLines={1}>
              {latestAnnouncement.title}
            </Text>
            <Text style={[typography.body, styles.annSnippet]} numberOfLines={2}>
              {latestAnnouncement.body}
            </Text>
          </Card>
        </View>
      )}

      {/* Profile Details Sheet */}
      <ProfileSheet
        visible={profileModalVisible}
        onClose={() => setProfileModalVisible(false)}
        onSignOut={signOut}
        userId={user?.id}
        name={profileData?.fullName}
        email={profileData?.email}
        teamName={profileData?.teamName}
        teamTrack={profileData?.teamTrack}
        seating={profileData?.seating}
        busName={profileData?.busName}
        role={profileData?.role}
        loading={loadingProfile}
      />

      {/* Notification Permission Pre-Prompt Modal */}
      {user && (
        <NotificationPromptModal
          visible={notifModalVisible}
          userId={user.id}
          onClose={() => setNotifModalVisible(false)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  offlineBanner: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radius.pill,
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[12],
    alignSelf: 'center',
    marginBottom: spacing[12],
  },
  offlineText: {
    ...typography.captionMedium,
    color: colors.warning,
    fontSize: 11,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[14],
  },
  headerInfo: {
    flex: 1,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[8],
  },
  brandTitle: {
    fontFamily: fontFamilies.racing,
    fontSize: 22,
    lineHeight: 28,
    color: colors.white,
    letterSpacing: -0.3,
  },
  brandYear: {
    fontFamily: fontFamilies.regular,
    fontSize: 22,
    lineHeight: 28,
    color: colors.darkText,
  },
  driverGreeting: {
    ...typography.captionMedium,
    color: colors.muted,
    marginTop: 2,
    letterSpacing: 0.4,
  },
  headerRule: {
    marginBottom: spacing[18],
  },
  homeSubTabs: {
    marginBottom: spacing[18],
  },
  garageExtras: {
    marginTop: spacing[12],
    gap: spacing[10],
  },
  garageRule: {
    marginBottom: 2,
  },
  garageMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  garageActionBtn: {
    marginTop: spacing[4],
  },
  radioList: {
    gap: spacing[12],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  headerButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.small,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  profileButton: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  unreadDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  teamCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamTitleBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
    flexWrap: 'wrap',
  },
  teamNameText: {
    fontFamily: fontFamilies.racing,
    fontSize: 15,
    color: colors.white,
  },
  homeSeatingGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderRadius: radius.small,
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[8],
    marginTop: spacing[12],
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  homeSeatingBox: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  homeSeatingLabel: {
    fontSize: 9,
    fontFamily: fontFamilies.semiBold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  homeSeatingValue: {
    fontSize: 12,
    fontFamily: fontFamilies.racing,
    color: colors.white,
  },
  homeSeatingDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  loadingContainer: {
    gap: spacing[12],
    marginBottom: spacing[20],
  },
  heroCard: {
    marginBottom: spacing[20],
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[10],
  },
  liveIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  heroLocation: {
    ...typography.caption,
    color: colors.darkText,
    maxWidth: 160,
  },
  heroTitle: {
    color: colors.white,
    fontSize: 18,
    lineHeight: 24,
    marginVertical: spacing[4],
  },
  heroTimeRange: {
    ...typography.captionMedium,
    color: colors.darkText,
    marginBottom: spacing[16],
  },
  heroProgress: {
    marginBottom: spacing[12],
  },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroFooterText: {
    ...typography.caption,
    color: colors.darkText,
  },
  heroFooterPercentage: {
    fontFamily: fontFamilies.racing,
    fontSize: 12,
    color: colors.white,
  },
  heroStartsInBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: radius.small,
    padding: spacing[10],
    marginTop: spacing[8],
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroStartsInText: {
    ...typography.captionMedium,
    color: colors.white,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.darkText,
    marginTop: spacing[4],
  },
  section: {
    marginBottom: spacing[20],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[8],
  },
  sectionTitleSpacing: {
    marginBottom: spacing[8],
  },
  upNextCard: {
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[16],
  },
  teaserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[12],
  },
  teaserContent: {
    flex: 1,
    gap: spacing[4],
  },
  teaserBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[8],
  },
  teaserUnlockAt: {
    ...typography.caption,
    color: colors.darkText,
  },
  teaserCountdown: {
    fontFamily: fontFamilies.racing,
    color: colors.white,
    fontSize: 20,
    marginTop: 2,
  },
  teaserLiveTitle: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
    color: colors.white,
    marginTop: spacing[4],
  },
  viewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  viewPillText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: colors.white,
  },
  annHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[4],
  },
  annTitle: {
    color: colors.white,
    marginBottom: spacing[4],
  },
  annSnippet: {
    color: colors.darkText,
  },
  mb20: {
    marginBottom: spacing[20],
  },
});
