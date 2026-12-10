import type { Trip } from "./types";

export const getChampionshipPart = (
  date: string,
  secondHalfStartDate: string,
): "first" | "second" =>
  secondHalfStartDate && date >= secondHalfStartDate ? "second" : "first";

export const sortTrips = (trips: Trip[]): Trip[] => {
  return [...trips].sort((a, b) => {
    const dateDifference = new Date(b.date).getTime() - new Date(a.date).getTime();

    if (dateDifference !== 0) {
      return dateDifference;
    }

    return a.name.localeCompare(b.name);
  });
};
