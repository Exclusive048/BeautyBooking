"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { UI_FMT } from "@/lib/ui/fmt";
import * as UI_TEXT from "@/lib/ui/text";
import { assignLanes, laneStyle } from "@/lib/calendar/lane-layout";
import { HScrollShadow } from "@/components/ui/h-scroll-shadow";
import { useFocusHighlight } from "@/hooks/use-focus-highlight";
import { formatLocalHm, toUtcFromLocalDateTime } from "@/lib/schedule/timezone";
import { BOOKING_CELL_CLASS } from "../../lib/booking-status-display";
import { isPendingClientReschedule } from "../../lib/reschedule-decision";
import {
  SLOT_HEIGHT_PX,
  durationPx,
  formatTime,
  gridHeightPx,
  gridTotalSlots,
  iterateSlotMinutes,
  offsetPxFromMinute,
  parseDateKey,
  salonMinuteOfDay,
  type GridWindow,
} from "../../lib/time-grid";
import type {
  ScheduleBookingCell,
  ScheduleBreakCell,
  ScheduleDayData,
} from "../../server/types";
import { BookingActionMenu } from "../dialogs/booking-action-menu";
import { CreateBookingDialog } from "../dialogs/create-booking-dialog";
import { CurrentTimeLine } from "./current-time-line";
import { DisabledMasterOverlay } from "./disabled-master-overlay";
import { scrollBehavior } from "@/lib/ui/scroll";
import { MasterColumnHeader } from "./master-column-header";
import { TimeAxis } from "./time-axis";
import { Button } from "@/components/ui/button";

const T = UI_TEXT.studioCabinet.scheduleV2;

type Props = {
  studioId: string;
  day: ScheduleDayData;
  services: Array<{
    id: string;
    name: string;
    durationMin: number;
    priceKopeks: number;
    masterIds: string[];
  }>;
  /**
   * STUDIO-MASTERS-PRIVACY-FIX-A: decoded master id from the
   * `?master=<token>` deep-link (verified server-side). When set, the
   * grid scrolls horizontally so this master's column is in view and
   * the column header gets a soft accent ring. Null/undefined means
   * "no deep-link" — grid renders normally.
   */
  focusMasterId?: string;
  /**
   * FIX-STUDIO-CALENDAR-SALON-TZ: the salon's own tz. Drives both the
   * booking-cell vertical POSITION and its "HH:MM" LABEL so they agree
   * with each other and with the salon-local axis — regardless of the
   * admin's browser tz.
   */
  timezone: string;
};

export function DayGrid({
  studioId,
  day,
  timezone,
  services,
  focusMasterId,
}: Props) {
  const [createSlot, setCreateSlot] = useState<{
    masterId: string;
    startAtUtc: string;
  } | null>(null);
  const [activeBooking, setActiveBooking] =
    useState<ScheduleBookingCell | null>(null);

  // BOOKING-STUDIO-RESCHEDULE-PARITY-01: `?focus=<bookingId>` deep-link reader
  // (shared convention). A notification (e.g. reschedule request) links here
  // with `?date=<salon-day>&focus=<id>` so the correct day loads and the cell
  // scrolls into view + highlights. Ready signal = booking count (re-triggers
  // when data changes); graceful no-op if the id isn't on the current day.
  useFocusHighlight(day.bookings.length);

  const gridWindow = day.gridWindow;
  const slotMinutes = Array.from(iterateSlotMinutes(gridWindow));

  // STUDIO-MASTERS-PRIVACY-FIX-A: scroll the focused master's column
  // into view when the page arrives with a verified `?master=<token>`.
  // Mount-gated useEffect — runs once after hydration, no
  // SSR/CSR mismatch risk.
  const focusedColumnRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!focusMasterId || !focusedColumnRef.current) return;
    focusedColumnRef.current.scrollIntoView({
      behavior: scrollBehavior(),
      block: "nearest",
      inline: "center",
    });
  }, [focusMasterId]);

  const handleEmptyClick = (masterId: string, slotMinutesValue: number) => {
    // FIX-STUDIO-CALENDAR-SALON-TZ: the grid axis is salon-local, so a
    // clicked slot minute-of-day is a salon-local HH:MM. Convert it back
    // to the correct UTC instant on the salon day (not the browser day).
    const salonDay = parseDateKey(day.dateKey);
    const hour = Math.floor(slotMinutesValue / 60);
    const minute = slotMinutesValue % 60;
    const startUtc = toUtcFromLocalDateTime(salonDay, hour, minute, timezone);
    setCreateSlot({ masterId, startAtUtc: startUtc.toISOString() });
  };

  if (day.columns.length === 0) {
    return (
      <div className="rounded-2xl border border-border-subtle bg-bg-card p-8 text-center text-sm text-text-sec">
        {T.empty.noMasters}
      </div>
    );
  }

  return (
    <>
      {/* FIX-BATCH-E: HScrollShadow makes the horizontal scroll discoverable when
          more master columns exist than fit at ≤1280 (edge fade). The inner div
          stays the scroll parent so the sticky time axis / headers keep working. */}
      <HScrollShadow
        wrapperClassName="rounded-2xl border border-border-subtle bg-bg-card"
        scrollClassName="flex max-h-[70vh] overflow-auto"
      >
          {/* Time axis sticky left */}
          <div className="sticky left-0 z-30 bg-bg-card">
            {/* UX-PASS-01: угол над осью времени закреплён и сверху — раньше он
                уезжал вверх вместе с осью, и подписи часов наезжали на шапки
                мастеров. Колонка оси (z-30) выше шапок (z-20), угол — выше
                подписей внутри неё. */}
            <div className="sticky top-0 z-10 h-12 border-b border-r border-border-subtle bg-bg-card" />
            <TimeAxis gridWindow={gridWindow} />
          </div>

          {/* Master columns */}
          <div className="flex">
            {day.columns.map((column) => {
              const bookingsForColumn = day.bookings.filter(
                (b) => b.masterId === column.id,
              );
              // FIX-BATCH-E: split overlapping bookings in this master's column
              // into side-by-side lanes (epoch-ms axis) — no more stacking.
              const columnLanes = assignLanes(
                bookingsForColumn.map((b) => ({
                  id: b.id,
                  start: new Date(b.startAtUtc).getTime(),
                  end: new Date(b.endAtUtc).getTime(),
                })),
              );
              const breaksForColumn = day.breaks.filter(
                (b) => b.masterId === column.id,
              );
              const isFocused = focusMasterId === column.id;
              return (
                <div
                  key={column.id}
                  ref={isFocused ? focusedColumnRef : undefined}
                  className={cn(
                    "relative w-[200px] shrink-0 border-r border-border-subtle",
                    isFocused && "ring-2 ring-primary/40 ring-inset",
                  )}
                >
                  <div className="sticky top-0 z-20 h-12">
                    <MasterColumnHeader master={column} />
                  </div>
                  <div
                    className={cn(
                      "relative",
                      !column.isAvailable && "pointer-events-none",
                    )}
                    style={{ height: gridHeightPx(gridWindow) }}
                  >
                    {/* Hour grid lines */}
                    {Array.from({ length: gridTotalSlots(gridWindow) }, (_, index) => (
                      <div
                        key={index}
                        className={cn(
                          "absolute inset-x-0 border-t",
                          index % 2 === 0
                            ? "border-border-subtle"
                            : "border-border-subtle/40",
                        )}
                        style={{ top: index * SLOT_HEIGHT_PX }}
                      />
                    ))}

                    {/* Empty cells (clickable) */}
                    {column.isAvailable
                      ? slotMinutes.map((m, index) => (
                          <Button variant="wrapper"
                            key={m}
                            onClick={() => handleEmptyClick(column.id, m)}
                            className="absolute inset-x-0 transition-colors hover:bg-primary/5"
                            style={{
                              top: index * SLOT_HEIGHT_PX,
                              height: SLOT_HEIGHT_PX,
                            }}
                            aria-label={`${formatTime(m)} — ${T.cell.emptyHint}`}
                          />
                        ))
                      : null}

                    {/* Break cells */}
                    {breaksForColumn.map((entry) => (
                      <BreakCell
                        key={entry.id}
                        entry={entry}
                        timezone={timezone}
                        gridWindow={gridWindow}
                      />
                    ))}

                    {/* Booking cells */}
                    {bookingsForColumn.map((booking) => {
                      const start = new Date(booking.startAtUtc);
                      const end = new Date(booking.endAtUtc);
                      const { left, width } = laneStyle(columnLanes.get(booking.id));
                      const height = durationPx(start, end);
                      const style = {
                        top: offsetPxFromMinute(salonMinuteOfDay(start, timezone), gridWindow),
                        height,
                        left,
                        width,
                      };
                      // 2px of border + 8px of padding + 14px per complete row.
                      const twoRows = height >= 38;
                      const threeRows = height >= 52;
                      const timeRange = `${formatLocalHm(start, timezone)} — ${formatLocalHm(end, timezone)}`;
                      const headerClass = twoRows ? "flex flex-col" : "flex items-center gap-1.5";
                      if (booking.isPersonal) {
                        // STUDIO-MASTER-OWN-BOOKINGS-01: только занятость — ни
                        // данных клиента, ни меню действий (сервер их отклонил бы).
                        return (
                          <div
                            key={booking.id}
                            title={T.cell.personalBookingHint}
                            className={cn(
                              "absolute z-10 overflow-hidden rounded-lg border border-dashed border-border-subtle bg-bg-input px-1.5 py-1 text-left text-2xs leading-[14px] text-text-sec",
                              headerClass,
                            )}
                            style={style}
                          >
                            <div className="max-w-full shrink-0 truncate font-mono">{timeRange}</div>
                            <div className="truncate">{T.cell.personalBooking}</div>
                          </div>
                        );
                      }
                      const price = booking.priceKopeks > 0 ? UI_FMT.priceLabel(booking.priceKopeks) : null;
                      const pendingReschedule = isPendingClientReschedule(booking);
                      const label = [
                        timeRange, booking.clientName, booking.serviceTitle, price,
                        pendingReschedule && T.cell.rescheduleBadge,
                      ].filter(Boolean).join(", ");
                      return (
                        <Button variant="wrapper"
                          key={booking.id}
                          data-focus-id={booking.id}
                          onClick={() => setActiveBooking(booking)}
                          title={label}
                          aria-label={label}
                          className={cn(
                            // flex-col + justify-start: нативная <button> центрирует
                            // содержимое по вертикали, и у записи на три часа время
                            // стояло посередине карточки, а не у её начала.
                            "absolute z-10 flex flex-col justify-start overflow-hidden rounded-lg px-1.5 py-1 text-left text-2xs leading-[14px] transition-shadow hover:shadow-sm",
                            BOOKING_CELL_CLASS[booking.tone],
                          )}
                          style={style}
                        >
                          <span className={cn("shrink-0", headerClass)}>
                            <span className="flex max-w-full shrink-0 items-center gap-1">
                              <span className="truncate font-mono">{timeRange}</span>
                              {pendingReschedule ? <RefreshCw className="h-3 w-3 shrink-0 text-warning-text" aria-hidden /> : null}
                            </span>
                            <span className="truncate font-semibold">{booking.clientName || "—"}</span>
                          </span>
                          {threeRows ? (
                            <span className={cn(
                              "flex shrink-0",
                              height >= 66 ? "flex-col" : "items-center justify-between gap-1",
                            )}>
                              <span className="truncate opacity-80">{booking.serviceTitle}</span>
                              {price ? <span className="shrink-0 whitespace-nowrap font-mono">{price}</span> : null}
                            </span>
                          ) : null}
                        </Button>
                      );
                    })}

                    {/* Current time line */}
                    {column.isAvailable ? (
                      <CurrentTimeLine
                        dateKey={day.dateKey}
                        timezone={timezone}
                        gridWindow={gridWindow}
                      />
                    ) : null}

                    {/* Disabled overlay */}
                    {!column.isAvailable ? <DisabledMasterOverlay /> : null}
                  </div>
                </div>
              );
            })}
          </div>
      </HScrollShadow>

      {/* Create dialog */}
      <CreateBookingDialog
        studioId={studioId}
        open={createSlot !== null}
        masterId={createSlot?.masterId ?? null}
        masters={day.columns}
        services={services}
        startAtUtc={createSlot?.startAtUtc ?? null}
        timezone={timezone}
        onClose={() => setCreateSlot(null)}
      />

      {/* Action menu for booking */}
      <BookingActionMenu
        studioId={studioId}
        booking={activeBooking}
        masters={day.columns}
        timezone={timezone}
        onClose={() => setActiveBooking(null)}
      />
    </>
  );
}

function BreakCell({
  entry,
  timezone,
  gridWindow,
}: {
  entry: ScheduleBreakCell;
  timezone: string;
  gridWindow: GridWindow;
}) {
  const start = new Date(entry.startAtUtc);
  const end = new Date(entry.endAtUtc);
  return (
    <div
      className="absolute left-1 right-1 z-1 flex items-center justify-center rounded-lg border border-dashed border-border-subtle bg-bg-input/60 text-2xs font-medium text-text-sec"
      style={{
        top: offsetPxFromMinute(salonMinuteOfDay(start, timezone), gridWindow),
        height: durationPx(start, end),
      }}
      title={entry.note ?? undefined}
    >
      {T.cell.breakLabel}
    </div>
  );
}
