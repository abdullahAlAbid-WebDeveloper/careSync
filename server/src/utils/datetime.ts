const dhakaDateTimeFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZoneName: "longOffset",
});

export const DHAKA_TIMEZONE = "Asia/Dhaka";

export function formatDhakaDateTime(date: Date): string {
  const parts = dhakaDateTimeFormatter.formatToParts(date);
  const valueOf = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  const year = valueOf("year");
  const month = valueOf("month");
  const day = valueOf("day");
  const hour = valueOf("hour");
  const minute = valueOf("minute");
  const offset = valueOf("timeZoneName").replace("GMT", "") || "+06:00";

  return `${year}-${month}-${day} ${hour}:${minute} ${offset}`;
}
