import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { ToastProvider } from "@/components/ui/toast";
import { BookingCardWeek } from "@/features/master/components/schedule/booking-card-week";
import { DayGrid } from "@/features/studio-cabinet/schedule/components/day-view/day-grid";
import type { ScheduleBookingCell } from "@/features/studio-cabinet/schedule/server/types";

const timezone = "Asia/Yekaterinburg";
const start = new Date("2026-12-05T06:00:00Z");
const noop = () => {};
const router = { back: noop, forward: noop, refresh: noop, push: noop, replace: noop, prefetch: noop, bfcacheId: "" };
const columns = [{ id: "master", name: "Ирина", avatarUrl: null, rating: 0, reviewsCount: 0, isAvailable: true, serviceIds: [] }];

function cards(duration: number) {
  const end = new Date(start.getTime() + duration * 60000);
  const booking: ScheduleBookingCell = {
    id: "booking", masterId: "master", startAtUtc: start.toISOString(), endAtUtc: end.toISOString(),
    status: "CONFIRMED", tone: "new", clientName: "Екатерина Комарова", clientPhone: null, isNewClient: true,
    serviceTitle: "Оформление бровей с окрашиванием", serviceId: "service", priceKopeks: 140000,
    proposedStartAtUtc: null, proposedEndAtUtc: null, actionRequiredBy: null, bookingPackageId: null, isPersonal: false,
  };
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={router}>
      <ToastProvider>
        <DayGrid studioId="studio" timezone={timezone} services={[]} day={{
          dateKey: "2026-12-05", dayStartIso: "2026-12-04T19:00:00Z", gridWindow: { startHour: 10, endHour: 14 },
          columns,
          bookings: duration === 45 ? [
            booking,
            { ...booking, id: "private", isPersonal: true, clientName: "", serviceTitle: "", priceKopeks: 0 },
          ] : [booking],
          breaks: [],
        }} />
        <div style={{ position: "relative", width: duration === 60 ? 320 : 160 }}>
          <BookingCardWeek topPx={0} heightPx={duration} timezone={timezone} showWorkContext wide={duration === 60} booking={{
            id: booking.id, rawStatus: booking.status, runtimeStatus: "CONFIRMED", clientName: booking.clientName,
            isNewClient: true, serviceTitle: booking.serviceTitle, durationMin: duration, startAtUtc: start, endAtUtc: end,
            startMinuteOfDay: 660, endMinuteOfDay: 660 + duration, price: booking.priceKopeks,
            actionRequiredBy: null, workContext: { kind: "PERSONAL" },
          }} />
        </div>
      </ToastProvider>
    </AppRouterContext.Provider>,
  );
}

process.stdout.write(JSON.stringify(Object.fromEntries(process.argv.slice(2).map(Number).map((n) => [n, cards(n)]))));
