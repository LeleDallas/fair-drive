import type { Dispatch, SetStateAction } from "react";
import type { Injury, Tab, Trip } from "../../../shared/types";
import { isPlayerInjuredOnDate } from "../../../shared/injuries";
import { getChampionshipPart } from "../../../shared/trips";

export const usePlan = (
  trips: Trip[],
  players: string[],
  injuries: Injury[],
  setTrips: Dispatch<SetStateAction<Trip[]>>,
  setActiveTab: Dispatch<SetStateAction<Tab>>,
  secondHalfStartDate: string,
) => {
  const generatePlan = (): void => {
    if (trips.length === 0) {
      alert("Prima inserisci almeno una trasferta.");
      return;
    }

    const pendingTrips = trips.filter((trip) => !trip.completed);

    if (pendingTrips.length === 0) {
      alert("Tutte le trasferte sono già state completate.");
      return;
    }

    const tripsWithoutKm = pendingTrips.filter((trip) => trip.totalKm <= 0);
    if (tripsWithoutKm.length > 0) {
      alert(
        `Ci sono ${tripsWithoutKm.length} trasferte da completare senza chilometri. Inserisci i km prima di generare i turni.`,
      );
      return;
    }

    const km: Record<string, { first: number; second: number }> = {};
    const turns: Record<string, { first: number; second: number }> = {};
    const assignments: Record<string, string[]> = {};

    players.forEach((player) => {
      km[player] = { first: 0, second: 0 };
      turns[player] = { first: 0, second: 0 };
    });

    trips.forEach((trip) => {
      if (trip.completed) {
        const part = getChampionshipPart(trip.date, secondHalfStartDate);

        trip.drivers.forEach((driver) => {
          if (km[driver]) {
            km[driver][part] += trip.totalKm;
            turns[driver][part] += 1;
          }
        });
      }
    });

    const sortedPending: Trip[] = [...pendingTrips].sort((a, b) => {
      if (b.totalKm !== a.totalKm) {
        return b.totalKm - a.totalKm;
      }
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });

    sortedPending.forEach((trip) => {
      const part = getChampionshipPart(trip.date, secondHalfStartDate);
      const availablePlayers: string[] = players.filter(
        (player) => !isPlayerInjuredOnDate(injuries, player, trip.date),
      );

      const pool: string[] = availablePlayers.length > 0 ? availablePlayers : players;

      const candidates: string[] = [...pool].sort((a, b) => {
        if (km[a][part] !== km[b][part]) {
          return km[a][part] - km[b][part];
        }

        if (turns[a][part] !== turns[b][part]) {
          return turns[a][part] - turns[b][part];
        }

        return players.indexOf(a) - players.indexOf(b);
      });

      const driver: string = candidates[0];

      assignments[trip.id] = [driver];

      km[driver][part] += trip.totalKm;
      turns[driver][part] += 1;
    });

    setTrips((current) =>
      current.map((trip) => ({
        ...trip,
        drivers: trip.completed ? trip.drivers : (assignments[trip.id] ?? []),
      })),
    );

    setActiveTab("piano");
  };

  const clearAssignments = (): void => {
    const confirmed = window.confirm("Vuoi cancellare i turni non ancora completati?");

    if (!confirmed) {
      return;
    }

    setTrips((current) =>
      current.map((trip) => ({
        ...trip,
        drivers: trip.completed ? trip.drivers : [],
      })),
    );
  };

  const setTripCompleted = (id: string, completed: boolean): void => {
    setTrips((current) =>
      current.map((trip) =>
        trip.id === id
          ? {
              ...trip,
              completed,
            }
          : trip,
      ),
    );
  };
  return { generatePlan, clearAssignments, setTripCompleted };
};
