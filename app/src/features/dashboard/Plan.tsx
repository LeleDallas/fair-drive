import { useEffect, useRef, useState } from "react";
import { EmptyState } from "../../shared/components/EmptyState";
import { getChampionshipPart, sortTrips } from "../../shared/trips";
import type { Trip } from "../../shared/types";

interface PlayerMileageRowProps {
  player: string;
  comparisonKm: number;
  selectedKm: number;
  selectedTurns: number;
  scaleKm: number;
}

const PlayerMileageRow = ({
  player,
  comparisonKm,
  selectedKm,
  selectedTurns,
  scaleKm,
}: PlayerMileageRowProps) => {
  const [displayedKm, setDisplayedKm] = useState(selectedKm);
  const displayedKmRef = useRef(selectedKm);
  const previousKmRef = useRef(selectedKm);

  useEffect(() => {
    if (Object.is(previousKmRef.current, selectedKm)) {
      return;
    }

    previousKmRef.current = selectedKm;

    const startKm = displayedKmRef.current;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frameId = requestAnimationFrame(() => {
        displayedKmRef.current = selectedKm;
        setDisplayedKm(selectedKm);
      });

      return () => cancelAnimationFrame(frameId);
    }

    const duration = 800;
    const startedAt = performance.now();
    let frameId = 0;

    const animate = (now: number): void => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const nextKm = startKm + (selectedKm - startKm) * easedProgress;

      displayedKmRef.current = nextKm;
      setDisplayedKm(nextKm);

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameId);
  }, [selectedKm]);

  const toWidth = (value: number): string =>
    `${Math.min(Math.max((value / scaleKm) * 100, 0), 100)}%`;

  return (
    <div className="phase-player-row">
      <strong className="phase-player-name">{player}</strong>
      <div
        className="progress ghost-progress"
        role="progressbar"
        aria-label={`${player}: ${Math.round(selectedKm)} km nella parte selezionata, ${Math.round(comparisonKm)} km nell'altra parte`}
        aria-valuenow={Math.round(selectedKm)}
        aria-valuemin={0}
        aria-valuemax={Math.round(scaleKm)}
      >
        <div
          className="phase-ghost-fill"
          style={{ width: toWidth(comparisonKm) }}
          aria-hidden="true"
        />
        <div className="phase-current-fill" style={{ width: toWidth(selectedKm) }} />
      </div>
      <div className="phase-km-value">
        <strong>{Math.round(displayedKm).toLocaleString("it-IT")} km</strong>
        <small>{selectedTurns} turni</small>
        <span className="phase-comparison-value">
          {Math.round(comparisonKm).toLocaleString("it-IT")} km confronto
        </span>
      </div>
    </div>
  );
};

interface PlanProps {
  trips: Trip[];
  players: string[];
  secondHalfStartDate: string;
  setSecondHalfStartDate: (date: string) => void;
  formatDate: (date: string) => string;
  generatePlan: () => void;
  clearAssignments: () => void;
  editTrip: (trip: Trip) => void;
  setTripCompleted: (id: string, completed: boolean) => void;
  deleteTrip: (id: string) => void;
}

export const Plan: React.FC<PlanProps> = ({
  trips,
  players,
  secondHalfStartDate,
  setSecondHalfStartDate,
  formatDate,
  generatePlan,
  clearAssignments,
  setTripCompleted,
  editTrip,
  deleteTrip,
}: PlanProps) => {
  const [selectedPart, setSelectedPart] = useState<"first" | "second">(() => {
    const today = new Date();
    const todayDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    return getChampionshipPart(todayDate, secondHalfStartDate);
  });
  const hasPlan: boolean = trips.some((trip) => trip.drivers.length > 0);
  const sortedTrips: Trip[] = sortTrips(trips);
  const completedTrips: Trip[] = sortedTrips.filter((trip) => trip.completed);
  const pendingTrips: Trip[] = sortedTrips.filter((trip) => !trip.completed);
  const createPartStats = () => ({
    totals: players.reduce<Record<string, number>>((result, player) => {
      result[player] = 0;
      return result;
    }, {}),
    turns: players.reduce<Record<string, number>>((result, player) => {
      result[player] = 0;
      return result;
    }, {}),
  });
  const partStats = {
    first: createPartStats(),
    second: createPartStats(),
  };

  trips.forEach((trip) => {
    const part = getChampionshipPart(trip.date, secondHalfStartDate);

    trip.drivers.forEach((driver) => {
      if (partStats[part].totals[driver] !== undefined) {
        partStats[part].totals[driver] += trip.totalKm;
        partStats[part].turns[driver] += 1;
      }
    });
  });

  const getPartAverage = (part: "first" | "second"): number => {
    const total = Object.values(partStats[part].totals).reduce((sum, km) => sum + km, 0);

    return players.length > 0 ? total / players.length : 0;
  };

  const orderedPlayers = [...players].sort(
    (a, b) =>
      partStats[selectedPart].totals[b] - partStats[selectedPart].totals[a] ||
      partStats[selectedPart].turns[b] - partStats[selectedPart].turns[a],
  );
  const comparisonPart = selectedPart === "first" ? "second" : "first";

  const scaleKm = Math.max(
    1,
    ...Object.values(partStats.first.totals),
    ...Object.values(partStats.second.totals),
  );

  const completedByMonth = completedTrips.reduce<Map<string, Trip[]>>((groups, trip) => {
    const monthKey = trip.date.slice(0, 7);
    const monthTrips = groups.get(monthKey) ?? [];

    monthTrips.push(trip);
    groups.set(monthKey, monthTrips);

    return groups;
  }, new Map());

  return (
    <section>
      <div className="section-title">
        <div>
          <span className="section-kicker">DISTRIBUZIONE AUTOMATICA</span>

          <h2>Il piano dei turni</h2>
        </div>

        <div className="actions">
          <button className="button secondary" onClick={clearAssignments} disabled={!hasPlan}>
            ↻ Azzera
          </button>

          <button className="button primary" onClick={generatePlan}>
            ✨ Genera turni
          </button>
        </div>
      </div>

      <div className="phase-settings">
        <label htmlFor="second-half-start-date">Inizio seconda parte</label>
        <input
          id="second-half-start-date"
          type="date"
          value={secondHalfStartDate}
          onChange={(event) => setSecondHalfStartDate(event.target.value)}
        />
        <p>
          La prima parte comprende le trasferte precedenti a questa data. I turni vengono
          bilanciati separatamente nelle due parti.
          {!secondHalfStartDate && " Imposta la data per separare i conteggi."}
        </p>
      </div>

      <div
        className="phase-view-toggle"
        role="group"
        aria-label="Parte di campionato da visualizzare"
      >
        <button
          type="button"
          className={selectedPart === "first" ? "active" : ""}
          aria-pressed={selectedPart === "first"}
          onClick={() => setSelectedPart("first")}
        >
          Prima parte
        </button>
        <button
          type="button"
          className={selectedPart === "second" ? "active" : ""}
          aria-pressed={selectedPart === "second"}
          onClick={() => setSelectedPart("second")}
        >
          Seconda parte
        </button>
      </div>

      <div className="phase-leaderboard">
        <div className="phase-leader-header">
          <span>Giocatore</span>
          <div className="phase-bar-legend" aria-label="Legenda delle barre">
            <span>
              <i className="phase-legend-swatch previous" />
              Confronto: {comparisonPart === "first" ? "prima" : "seconda"} · media{" "}
              {Math.round(getPartAverage(comparisonPart))} km
            </span>
            <span>
              <i className="phase-legend-swatch current" />
              Selezionata: {selectedPart === "first" ? "prima" : "seconda"}
              {selectedPart === "second" && secondHalfStartDate
                ? ` dal ${formatDate(secondHalfStartDate)}`
                : ""}{" "}
              · media {Math.round(getPartAverage(selectedPart))} km
            </span>
          </div>
          <span className="phase-header-value">Km · turni</span>
        </div>

        {orderedPlayers.map((player) => (
          <PlayerMileageRow
            key={player}
            player={player}
            comparisonKm={partStats[comparisonPart].totals[player]}
            selectedKm={partStats[selectedPart].totals[player]}
            selectedTurns={partStats[selectedPart].turns[player]}
            scaleKm={scaleKm}
          />
        ))}
      </div>

      {!hasPlan ? (
        <EmptyState
          icon="🚘"
          title="Il piano non è ancora stato generato"
          text="Inserisci o genera tutte le trasferte, completa i chilometri e premi «Genera turni»."
          action={generatePlan}
        />
      ) : (
        <>
          <div className="section-title small-title">
            <div>
              <span className="section-kicker">CALENDARIO</span>

              <h2>Chi guida</h2>
            </div>
          </div>

          <div className="schedule">
            {pendingTrips.map((trip) => (
              <div className="schedule-row" key={trip.id}>
                <div className="schedule-date">
                  <strong>{formatDate(trip.date)}</strong>

                  <span>{trip.type}</span>
                </div>

                <div className="schedule-name">
                  <strong>{trip.name}</strong>

                  <span>
                    {trip.km} km andata · {trip.totalKm} km totali
                  </span>
                </div>

                <div className="driver">
                  <span>🚗</span>

                  <strong>{trip.drivers.join(", ") || "Non assegnato"}</strong>
                </div>

                <div className="row-actions">
                  <button className="complete" onClick={() => setTripCompleted(trip.id, true)}>
                    ✓ Fatto
                  </button>
                  <button onClick={() => editTrip(trip)}>Modifica</button>

                  <button className="delete" onClick={() => deleteTrip(trip.id)}>
                    Elimina
                  </button>
                </div>
              </div>
            ))}
            {completedTrips.length > 0 && (
              <>
                <div className="section-title small-title completed-title">
                  <div>
                    <span className="section-kicker"> COMPLETATI </span>
                    <h2> Eventi fatti </h2>
                  </div>
                  <span className="counter"> ✓ {completedTrips.length} </span>
                </div>
                <div className="trip-months completed-schedule">
                  {[...completedByMonth.entries()].map(([monthKey, monthTrips], index) => (
                    <details className="trip-month" key={monthKey} open={index === 0}>
                      <summary>
                        <span>
                          {new Intl.DateTimeFormat("it-IT", {
                            month: "long",
                            year: "numeric",
                          }).format(new Date(`${monthKey}-01T12:00:00`))}
                        </span>

                        <span className="counter">{monthTrips.length} eventi</span>
                      </summary>

                      <div className="schedule completed-schedule">
                        {monthTrips.map((trip) => (
                          <div className="schedule-row completed-row" key={trip.id}>
                            <div className="schedule-date">
                              <strong>{formatDate(trip.date)}</strong>
                              <span>{trip.type}</span>
                            </div>
                            <div className="schedule-name">
                              <strong>✓ {trip.name}</strong>
                              <span>
                                {trip.km} km andata · {trip.totalKm} km totali
                              </span>
                            </div>
                            <div className="driver">
                              <span>🚗</span>
                              <strong>{trip.drivers.join(", ") || "Non assegnato"}</strong>
                            </div>
                            <div className="row-actions">
                              <button
                                className="reopen"
                                onClick={() => setTripCompleted(trip.id, false)}
                              >
                                ↩ Ripristina
                              </button>
                              <button onClick={() => editTrip(trip)}>Modifica</button>
                              <button className="delete" onClick={() => deleteTrip(trip.id)}>
                                Elimina
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
};
