import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Day = {
  id: number;
  name: string;
  date: string;
  lunch: string;
  dinner: string;
};

const COLORS = {
  page: "#F7F3EC",
  pageAlt: "#F3EEE6",
  text: "#2F2F2C",
  muted: "#A8A38F",
  muted2: "#B7B09D",
  accent: "#BF6B1F",
  accentSoft: "#D58B49",
  shell: "#ECE9E4",
  shellBorder: "rgba(255,255,255,0.74)",
  whiteCard: "#FBFBFA",
  creamCard: "#F4F0EA",
  line: "rgba(184,179,164,0.32)",
  pillBg: "rgba(255,255,255,0.58)",
  dark: "#2D2D2A",
  paleYellow: "#FEF6D9",
  footer: "#2D2D2A",
};

const shadowShell = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  android: {
    elevation: 6,
  },
  default: {},
});

const shadowCard = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  android: {
    elevation: 3,
  },
  default: {},
});

const shadowSoft = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  android: {
    elevation: 2,
  },
  default: {},
});

const shadowStrong = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  android: {
    elevation: 5,
  },
  default: {},
});

const INITIAL_DAYS: Day[] = [
  {
    id: 1,
    name: "Monday",
    date: "Oct 16",
    lunch: "Quinoa & Roast Veggie Bowl",
    dinner: "Slow-Cooked Pot Roast",
  },
  {
    id: 2,
    name: "Tuesday",
    date: "Oct 17",
    lunch: "Leftover Pot Roast Sandwiches",
    dinner: "",
  },
  {
    id: 3,
    name: "Wednesday",
    date: "Oct 18",
    lunch: "Zesty Lemon Greek Salad",
    dinner: "Homemade Gnocchi with Sage",
  },
  {
    id: 4,
    name: "Thursday",
    date: "Oct 19",
    lunch: "",
    dinner: "Sheet Pan Salmon & Asparagus",
  },
  {
    id: 5,
    name: "Friday",
    date: "Oct 20",
    lunch: "Avocado Toast & Poached Egg",
    dinner: "Artisanal Sourdough Pizza",
  },
  {
    id: 6,
    name: "Saturday",
    date: "Oct 21",
    lunch: "",
    dinner: "Farmers Market Scramble",
  },
  {
    id: 7,
    name: "Sunday",
    date: "Oct 22",
    lunch: "Sunday Brunch Platter",
    dinner: "Light Tomato Basil Soup",
  },
];

const DAYS_SHORT = ["S", "M", "T", "W", "T", "F", "S"];

function BookIcon() {
  return <Text style={styles.bookIcon}>📖</Text>;
}

function CalendarIcon() {
  return <Text style={styles.smallIcon}>🗓️</Text>;
}

function PlusIcon({ dark = false }: { dark?: boolean }) {
  return <Text style={[styles.plusIcon, dark && styles.plusIconDark]}>＋</Text>;
}

function PencilIcon() {
  return <Text style={styles.editIcon}>✎</Text>;
}

function CartIcon() {
  return <Text style={styles.cartIcon}>🛒</Text>;
}

export default function HearthWeeklyPlanner() {
  const [weekNumber, setWeekNumber] = useState(42);
  const [showCalendar, setShowCalendar] = useState(false);
  const weekRange = "Oct 16 — Oct 22, 2023";
  const days = INITIAL_DAYS;
  const calendarDays = useMemo(
    () => Array.from({ length: 31 }, (_, i) => i + 1),
    [],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.page} />
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroBackground}>
            <View style={styles.orbLeft} />
            <View style={styles.orbCenter} />
            <View style={styles.orbRight} />

            <View style={styles.nav}>
              <View style={styles.brandRow}>
                <View style={styles.brandIconWrap}>
                  <View style={styles.brandIconBox}>
                    <BookIcon />
                  </View>
                </View>
                <Text style={styles.brandText}>Hearth</Text>
              </View>

              <View style={styles.pillNav}>
                <Text style={styles.tabActive}>Planner</Text>
                <Text style={styles.tab}>Recipes</Text>
                <Text style={styles.tab}>Grocery</Text>
                <View style={styles.pillDivider} />
                <View style={styles.profileWrap}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>S</Text>
                  </View>
                  <Text style={styles.profileText}>Sarah&apos;s Kitchen</Text>
                </View>
              </View>
            </View>

            <View style={styles.container}>
              <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                  <View style={styles.headerMetaRow}>
                    <View style={styles.weekBadge}>
                      <Text style={styles.weekBadgeText}>
                        Week {weekNumber}
                      </Text>
                    </View>
                    <Text style={styles.handwritten}>Autumn Menu</Text>
                  </View>
                  <Text style={styles.headerTitle}>{weekRange}</Text>
                </View>

                <View style={styles.headerActions}>
                  <Pressable
                    onPress={() => setShowCalendar(true)}
                    style={({ pressed }) => [
                      styles.dateTrigger,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <CalendarIcon />
                    <Text style={styles.dateTriggerText}>Change Date</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.darkSquareBtn,
                      pressed && styles.pressedPhysical,
                    ]}
                  >
                    <PlusIcon dark />
                  </Pressable>
                </View>
              </View>

              <Modal
                visible={showCalendar}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCalendar(false)}
              >
                <Pressable
                  style={styles.modalBackdrop}
                  onPress={() => setShowCalendar(false)}
                >
                  <Pressable style={styles.calendarCard} onPress={() => {}}>
                    <View style={styles.calendarHeader}>
                      <Text style={styles.calendarArrow}>←</Text>
                      <Text style={styles.calendarMonth}>October 2023</Text>
                      <Text style={styles.calendarArrow}>→</Text>
                    </View>

                    <View style={styles.calendarWeekdays}>
                      {DAYS_SHORT.map((d, index) => (
                        <Text
                          key={`${d}-${index}`}
                          style={styles.calendarWeekday}
                        >
                          {d}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.calendarGrid}>
                      {calendarDays.map((i) => {
                        const selected = i === 16;
                        return (
                          <Pressable
                            key={i}
                            style={[
                              styles.calendarDay,
                              selected && styles.calendarDaySelected,
                            ]}
                            onPress={() => {
                              setWeekNumber(Math.ceil(i / 7));
                              setShowCalendar(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.calendarDayText,
                                selected && styles.calendarDayTextSelected,
                              ]}
                            >
                              {i}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Pressable>
                </Pressable>
              </Modal>

              <View style={styles.weekList}>
                <View style={styles.verticalLine} />

                {days.map((day) => (
                  <View key={day.id} style={styles.dayBlock}>
                    <View style={styles.dayHeader}>
                      <Text style={styles.dayShort}>
                        {day.name.slice(0, 3)}
                      </Text>
                      <Text style={styles.dayDate}>
                        {day.date.toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.shellCard}>
                      <View
                        style={[
                          styles.mealCard,
                          styles.lunchCard,
                          !day.lunch && styles.emptyMealCard,
                        ]}
                      >
                        <View style={styles.cardTopRow}>
                          <Text style={styles.mealLabelMuted}>
                            MID-DAY FUEL
                          </Text>
                          {day.lunch ? <PencilIcon /> : null}
                        </View>

                        {day.lunch ? (
                          <>
                            <Text style={styles.mealTitle}>{day.lunch}</Text>
                            <View style={styles.dotsRow}>
                              <View style={styles.dotSoft} />
                              <View style={styles.dotSoft} />
                            </View>
                          </>
                        ) : (
                          <View style={styles.emptyContent}>
                            <View style={styles.emptyPlusCircle}>
                              <PlusIcon />
                            </View>
                            <Text style={styles.emptyText}>Add Lunch</Text>
                          </View>
                        )}
                      </View>

                      <View
                        style={[
                          styles.mealCard,
                          styles.dinnerCard,
                          !day.dinner && styles.emptyMealCard,
                        ]}
                      >
                        <View style={styles.cardTopRow}>
                          <Text style={styles.mealLabelAccent}>
                            FAMILY DINNER
                          </Text>
                          {day.dinner ? <PencilIcon /> : null}
                        </View>

                        {day.dinner ? (
                          <>
                            <Text style={styles.mealTitle}>{day.dinner}</Text>
                            <View style={styles.dotsRow}>
                              <View style={styles.dotAccent} />
                              <View style={styles.dotAccent} />
                              <View style={styles.dotAccent} />
                            </View>

                            {day.name === "Friday" ? (
                              <View style={styles.noteCard}>
                                <Text style={styles.noteText}>
                                  Pizza Night! 🍕
                                </Text>
                              </View>
                            ) : null}
                          </>
                        ) : (
                          <View style={styles.emptyContent}>
                            <View style={styles.emptyPlusCircle}>
                              <PlusIcon />
                            </View>
                            <Text style={styles.emptyText}>Add Dinner</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.utilityRow}>
                <View style={styles.sharedRow}>
                  <View style={styles.avatarStack}>
                    <View
                      style={[
                        styles.stackAvatar,
                        { backgroundColor: COLORS.accent },
                      ]}
                    >
                      <Text style={styles.stackAvatarText}>S</Text>
                    </View>
                    <View
                      style={[
                        styles.stackAvatar,
                        styles.stackOverlap,
                        { backgroundColor: "#6E725F" },
                      ]}
                    >
                      <Text style={styles.stackAvatarText}>J</Text>
                    </View>
                    <View
                      style={[
                        styles.stackAvatar,
                        styles.stackOverlap,
                        { backgroundColor: "#D09A62" },
                      ]}
                    >
                      <Text style={styles.stackAvatarText}>M</Text>
                    </View>
                  </View>
                  <Text style={styles.sharedText}>
                    Shared with your household.
                  </Text>
                </View>

                <View style={styles.bottomActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <Text style={styles.secondaryBtnText}>
                      Print Weekly Menu
                    </Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      pressed && styles.pressedPhysical,
                    ]}
                  >
                    <CartIcon />
                    <Text style={styles.primaryBtnText}>
                      Generate Grocery List
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerInner}>
              <View style={styles.footerBrand}>
                <View style={styles.footerSquare} />
                <Text style={styles.footerBrandText}>Hearth</Text>
              </View>

              <View style={styles.footerLinks}>
                <Text style={styles.footerLink}>Privacy</Text>
                <Text style={styles.footerLink}>Help Center</Text>
                <Text style={styles.footerLink}>Settings</Text>
              </View>

              <Text style={styles.footerCopy}>© 2023 Hearth Kitchen Co.</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.page,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.page,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroBackground: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: COLORS.page,
    paddingTop: 24,
    paddingBottom: 44,
  },
  orbLeft: {
    position: "absolute",
    top: -40,
    left: -70,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "rgba(244,237,226,0.95)",
  },
  orbCenter: {
    position: "absolute",
    top: -68,
    left: "34%",
    width: 240,
    height: 240,
    borderRadius: 999,
    backgroundColor: "rgba(239,231,221,0.8)",
  },
  orbRight: {
    position: "absolute",
    top: -44,
    right: -78,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "rgba(232,228,217,0.82)",
  },
  nav: {
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 18,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  brandIconWrap: {
    ...shadowSoft,
  },
  brandIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "3deg" }],
  },
  bookIcon: {
    fontSize: 18,
    color: "#fff",
  },
  brandText: {
    marginLeft: 10,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "900",
    letterSpacing: -1,
    color: COLORS.text,
  },
  pillNav: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    rowGap: 8,
    columnGap: 14,
    backgroundColor: COLORS.pillBg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.76)",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    ...shadowSoft,
  },
  tabActive: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: COLORS.accent,
  },
  tab: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "#6F7362",
  },
  pillDivider: {
    width: 1,
    height: 16,
    backgroundColor: "rgba(165,165,141,0.28)",
  },
  profileWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D6A36C",
    borderWidth: 2,
    borderColor: "#fff",
  },
  avatarText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  profileText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
  },
  container: {
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  headerRow: {
    gap: 20,
    marginBottom: 30,
  },
  headerLeft: {},
  headerMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 10,
  },
  weekBadge: {
    backgroundColor: "rgba(191,107,31,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  weekBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  handwritten: {
    fontSize: 24,
    color: COLORS.muted2,
    fontFamily: Platform.select({
      ios: "Snell Roundhand",
      android: "cursive",
      default: undefined,
    }),
  },
  headerTitle: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: "900",
    letterSpacing: -1.7,
    color: COLORS.text,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dateTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
    ...shadowSoft,
  },
  smallIcon: {
    fontSize: 18,
    color: COLORS.accent,
  },
  dateTriggerText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  darkSquareBtn: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.dark,
    ...shadowStrong,
  },
  plusIcon: {
    fontSize: 18,
    color: COLORS.muted2,
    fontWeight: "700",
  },
  plusIconDark: {
    color: "#fff",
  },
  pressedSoft: {
    opacity: 0.96,
    transform: [{ scale: 0.992 }],
  },
  pressedPhysical: {
    transform: [{ translateY: 2 }],
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    backgroundColor: "rgba(45,45,42,0.14)",
  },
  calendarCard: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#fff",
    borderRadius: 34,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    ...shadowStrong,
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  calendarArrow: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.accent,
  },
  calendarMonth: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  calendarWeekdays: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  calendarWeekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.muted,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  calendarDay: {
    width: "13.2%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  calendarDaySelected: {
    backgroundColor: COLORS.accent,
    ...shadowSoft,
  },
  calendarDayText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  calendarDayTextSelected: {
    color: "#fff",
  },
  weekList: {
    position: "relative",
    gap: 22,
  },
  verticalLine: {
    position: "absolute",
    left: 28,
    top: 6,
    bottom: 6,
    width: 1,
    backgroundColor: COLORS.line,
  },
  dayBlock: {
    gap: 12,
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 12,
  },
  dayShort: {
    minWidth: 58,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "900",
    letterSpacing: -1.4,
    color: COLORS.text,
  },
  dayDate: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 2.3,
    color: COLORS.muted,
  },
  shellCard: {
    marginLeft: 0,
    borderRadius: 42,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    backgroundColor: COLORS.shell,
    borderWidth: 1,
    borderColor: COLORS.shellBorder,
    ...shadowShell,
  },
  mealCard: {
    position: "relative",
    borderRadius: 32,
    paddingHorizontal: 28,
    paddingTop: 28,
    paddingBottom: 22,
    minHeight: 136,
    ...shadowCard,
  },
  lunchCard: {
    backgroundColor: COLORS.whiteCard,
    marginBottom: 16,
  },
  dinnerCard: {
    backgroundColor: COLORS.creamCard,
  },
  emptyMealCard: {
    backgroundColor: "rgba(255,255,255,0.42)",
    borderWidth: 1.5,
    borderColor: "rgba(184,179,164,0.28)",
    borderStyle: "dashed",
    shadowOpacity: 0,
    elevation: 0,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  mealLabelMuted: {
    fontSize: 14,
    lineHeight: 16,
    fontWeight: "900",
    letterSpacing: 3.1,
    color: COLORS.muted,
  },
  mealLabelAccent: {
    fontSize: 14,
    lineHeight: 16,
    fontWeight: "900",
    letterSpacing: 3.1,
    color: COLORS.accent,
  },
  editIcon: {
    fontSize: 18,
    lineHeight: 18,
    color: COLORS.accent,
    fontWeight: "700",
  },
  mealTitle: {
    fontSize: 31,
    lineHeight: 39,
    fontWeight: "700",
    letterSpacing: -0.9,
    color: COLORS.text,
    marginBottom: 16,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dotSoft: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
  },
  dotAccent: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.accent,
  },
  emptyContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
  },
  emptyPlusCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(184,179,164,0.34)",
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.muted,
  },
  noteCard: {
    position: "absolute",
    right: -6,
    bottom: -18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.paleYellow,
    borderWidth: 1,
    borderColor: "#D7A56C",
    borderStyle: "dashed",
    transform: [{ rotate: "6deg" }],
    ...shadowSoft,
  },
  noteText: {
    fontSize: 18,
    color: COLORS.accent,
    fontFamily: Platform.select({
      ios: "Snell Roundhand",
      android: "cursive",
      default: undefined,
    }),
  },
  utilityRow: {
    marginTop: 36,
    gap: 20,
  },
  sharedRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarStack: {
    flexDirection: "row",
    marginRight: 14,
  },
  stackAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: COLORS.page,
  },
  stackOverlap: {
    marginLeft: -12,
  },
  stackAvatarText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  sharedText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6F7362",
  },
  bottomActions: {
    gap: 12,
  },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "rgba(184,179,164,0.26)",
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6F7362",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderRadius: 18,
    backgroundColor: COLORS.accent,
    ...shadowStrong,
  },
  cartIcon: {
    fontSize: 16,
    color: "#fff",
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  footer: {
    backgroundColor: COLORS.footer,
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  footerInner: {
    gap: 20,
  },
  footerBrand: {
    flexDirection: "row",
    alignItems: "center",
  },
  footerSquare: {
    width: 32,
    height: 32,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: COLORS.accent,
  },
  footerBrandText: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.6,
    color: "#F7F3EC",
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 22,
  },
  footerLink: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.52)",
  },
  footerCopy: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.32)",
  },
});
