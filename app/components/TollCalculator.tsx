"use client";

import React, { useState, useEffect } from "react"; import { useRouter } from "next/navigation";
import {
    MapPin,
    ArrowUpDown,
    ChevronDown,
    Upload,
    Search,
    Printer,
    Coins,
    FileText,
    LogOut,
} from "lucide-react";

export interface TripFormData {
    from: string;
    to: string;
    truckNumber: string;
    vehicleType: string;
    tripDate: string; // "YYYY-MM-DD" — used for range filtering
    startTime?: string;
    [key: string]: unknown; // tolerate extra fields without breaking storage
}

export interface TripRecord {
    id: string;
    truckNumber: string;
    tripDate: string; // "YYYY-MM-DD"
    generatedAt: string; // ISO timestamp of when the PDF was created
    formData: TripFormData;
    summary: RouteSummary;
    tollItems: TollItem[];
}

export interface TripDataFile {
    trips: TripRecord[];
}
interface TollItem {
    id: string;
    name: string;
    highway: string;
    state: string;
    distance: string;
    toll: number | null;
    timestamp: string | null;
    timestampDate: Date | null;   // ← new
    closingBalance: number | null;
    transactionId: string;
}

interface RouteSummary {
    distance: string;
    duration: string;
    plazaCount: number;
    totalToll: number;
    routeName: string;
    openingBalanceUsed: number;
    computedDuration: string;
    estimatedArrival: string;

}

interface NormalizedToll {
    name: string;
    highway: string;
    state: string;
    entryTimestamp: string | null;
    exitTimestamp: string | null;
    toll: number | null;
    distanceMeters: number | null;      // ← new: distance from origin to this toll
    exitDistanceMeters: number | null;  // ← new: for ticket-system tolls, distance at exit point
}

function normalizeToll(t: any): NormalizedToll {
    const hasStartEnd = t?.start && t?.end;

    const name = hasStartEnd
        ? `${t.start?.name ?? "Entry"} → ${t.end?.name ?? "Exit"}`
        : t?.name ?? "Toll Plaza";

    const highway = hasStartEnd
        ? t.start?.road ?? t.end?.road ?? "—"
        : t?.road ?? "—";

    const state = hasStartEnd
        ? t.start?.state ?? t.end?.state ?? "Maharashtra"
        : t?.state ?? "Maharashtra";

    const entryTimestamp = hasStartEnd
        ? t.start?.timestamp_localized ?? null
        : t?.timestamp_localized ?? null;

    const exitTimestamp = hasStartEnd ? t.end?.timestamp_localized ?? null : null;

    const toll = t?.tagCost ?? t?.cashCost ?? null;

    const distanceMeters = hasStartEnd
        ? t.start?.arrival?.distance ?? null
        : t?.arrival?.distance ?? null;

    const exitDistanceMeters = hasStartEnd
        ? t.end?.arrival?.distance ?? null
        : null;

    return {
        name,
        highway,
        state,
        entryTimestamp,
        exitTimestamp,
        toll,
        distanceMeters,
        exitDistanceMeters,
    };
}


export default function TollCalculator() {
    const router = useRouter();

    const [calculated, setCalculated] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [tollPlazas, setTollPlazas] = useState<TollItem[]>([]);
    const [summary, setSummary] = useState<RouteSummary | null>(null);
    const [pdfLoading, setPdfLoading] = useState(false);
    const [statementLoading, setStatementLoading] = useState(false);
    const [account, setAccount] = useState<{ username: string; credits: number | null; role: "admin" | "user" } | null>(null);
    const [routeChoices, setRouteChoices] = useState<any[]>([]);
    const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
    const [statementError, setStatementError] = useState<string | null>(null);


    const [formData, setFormData] = useState({
        from: "Nagpur",
        to: "Mumbai",
        vehicleType: "Car / Jeep / Van",
        route: "Auto (best coverage)",
        truckNumber: "RJ17GA7895",
        ownerName: "Sanjay Kumar",
        mobile: "",
        tripDate: new Date().toISOString().split("T")[0],
        startTime: "",
        openingBalance: "",
        statementFrom: new Date().toISOString().split("T")[0],
        statementTo: new Date().toISOString().split("T")[0],
        avgSpeed: "40",
    });

    const [pdfRenderData, setPdfRenderData] = useState<{
        formData: typeof formData;
        summary: RouteSummary;
        tollItems: TollItem[];
        dateLabel?: string;   // ← add this

    } | null>(null);
    const loadAccount = async () => {
        try {
            const res = await fetch("/api/auth/me");
            const data = await res.json();
            if (res.ok) {
                setAccount({ username: data.username, credits: data.credits, role: data.role });
            }
        } catch {
            // Non-fatal — balance pill just won't render a number; page still works.
        }
    };

    useEffect(() => {
        loadAccount();
    }, []);

const exportPdfElement = async (filename: string) => {
  const html2pdf = (await import("html2pdf.js")).default;
  const element = document.getElementById("pdf-template");
  if (!element) throw new Error("PDF template element not found");

  element.style.display = "block";
  try {
    const opt = {
      margin: 0,
      filename,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" as const },
    };

    // Detect if running inside our React Native WebView wrapper
    const isInMobileApp = typeof (window as any).ReactNativeWebView !== "undefined";

if (isInMobileApp) {
  const pdfWorker: any = html2pdf().set(opt).from(element);
  const pdfBase64: string = await pdfWorker.outputPdf("datauristring");

  const base64Data = pdfBase64.split(",")[1];

  (window as any).ReactNativeWebView.postMessage(
    JSON.stringify({
      type: "PDF_BASE64",
      filename,
      base64: base64Data,
    })
  );
}else {
      await html2pdf().set(opt).from(element).save();
    }
  } finally {
    element.style.display = "none";
  }
};

    const handleLogout = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } finally {
            router.push("/login");
        }
    };
    // Formats an ISO date string ("2026-08-03") as "03 August 26" for display.
    // Keep the raw ISO value in formData for the <input type="date"> to work correctly —
    // only use this when showing the date to the user.
    function formatDisplayDate(isoDate: string): string {
        if (!isoDate) return "—";
        const date = new Date(isoDate);
        if (isNaN(date.getTime())) return isoDate;

        const day = date.toLocaleDateString("en-IN", { day: "2-digit" });
        const month = date.toLocaleDateString("en-IN", { month: "long" });
        const year = date.toLocaleDateString("en-IN", { year: "2-digit" });

        return `${day} ${month} ${year}`;
    }
    const buildFromRoute = (route: any) => {
        let runningBalance = formData.openingBalance
            ? Number(formData.openingBalance)
            : generateAutoOpeningBalance(formData.truckNumber || formData.mobile || "DEFAULT");

        const openingBalanceUsed = runningBalance;

        const speedKmph = Number(formData.avgSpeed) || 40;
        const tripStart = getTripStartDateTime(formData.tripDate, formData.startTime);

        const plazas: TollItem[] = (route.tolls ?? []).map((t: any, idx: number) => {
            const n = normalizeToll(t);

            if (runningBalance !== null && n.toll) {
                runningBalance -= n.toll;
            }

            // Use the exit distance if it's a ticket-system corridor (charge
            // happens at the exit point), otherwise the toll's own distance.
            const relevantDistance = n.exitDistanceMeters ?? n.distanceMeters;
            const computedEta = computeEtaFromDistance(tripStart, relevantDistance, speedKmph);

            return {
                id: `${route.summary?.name ?? "route"}-${idx}`,
                name: n.name,
                highway: n.highway,
                state: n.state,
                distance: relevantDistance != null ? `${(relevantDistance / 1000).toFixed(1)} km` : "—",
                toll: n.toll,
                timestamp: formatDateTime(computedEta) ?? n.exitTimestamp ?? n.entryTimestamp,
                timestampDate: computedEta,   // ← new: real Date, for the PDF
                closingBalance: runningBalance,
                transactionId: generateDummyTransactionId(),
            };
        });

        // Whole-trip duration/arrival computed the same way, using total
        // route distance — consistent with the per-toll numbers above,
        // instead of mixing in TollGuru's own (car-speed) duration estimate.
        const totalDistanceMeters = route?.summary?.distance?.value ?? null;
        const totalHours =
            totalDistanceMeters != null && speedKmph > 0 ? totalDistanceMeters / 1000 / speedKmph : null;
        const estimatedArrivalDate =
            totalHours != null ? new Date(tripStart.getTime() + totalHours * 3600 * 1000) : null;

        setTollPlazas(plazas);
        setSummary({
            distance: route?.summary?.distance?.metric ?? "—",
            duration: totalHours != null ? formatDurationHours(totalHours) : route?.summary?.duration?.text ?? "—",
            plazaCount: plazas.length,
            totalToll: route?.costs?.tag ?? route?.costs?.cash ?? 0,
            routeName: route?.summary?.name ?? `${formData.from} to ${formData.to}`,
            openingBalanceUsed,
            computedDuration: totalHours != null ? formatDurationHours(totalHours) : "—",
            estimatedArrival: formatDateTime(estimatedArrivalDate) ?? "—",
        });
        setCalculated(true);
    };

    // Builds the trip's actual start datetime from tripDate + startTime,
    // same fallback logic your API route already uses (default 09:00 IST).
    function getTripStartDateTime(tripDate: string, startTime: string): Date {
        const time = startTime && startTime.length > 0 ? startTime : "09:00";
        const dt = new Date(`${tripDate}T${time}:00+05:30`);
        return isNaN(dt.getTime()) ? new Date() : dt;
    }

    // Given a start time, a distance (meters) from origin, and an average
    // speed (km/h), returns the estimated arrival Date at that distance.
    function computeEtaFromDistance(start: Date, distanceMeters: number | null, speedKmph: number): Date | null {
        if (distanceMeters == null || !speedKmph || speedKmph <= 0) return null;
        const distanceKm = distanceMeters / 1000;
        const hours = distanceKm / speedKmph;
        return new Date(start.getTime() + hours * 3600 * 1000);
    }

    // Formats a duration in hours (decimal) as "Xh Ym", matching TollGuru's style.
    function formatDurationHours(hours: number): string {
        const totalMinutes = Math.round(hours * 60);
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        return `${h} h ${m} min`;
    }

    // Formats a Date for display, matching your existing timestamp style.
    function formatDateTime(d: Date | null): string | null {
        if (!d) return null;
        return d.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    }

    function generateDummyTransactionId(): string {
        let id = "";
        for (let i = 0; i < 12; i++) {
            id += Math.floor(Math.random() * 10);
        }
        return id;
    }

    const handleCalculate = async () => {
        setLoading(true);
        setError(null);
        setCalculated(false);
        setRouteChoices([]);

        try {
            const res = await fetch("/api/toll", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    from: formData.from,
                    to: formData.to,
                    vehicleType: formData.vehicleType,
                    tripDate: formData.tripDate,
                    startTime: formData.startTime,
                }),
            });

            const data = await res.json();

            // TEMP DEBUG: full raw response from TollGuru, straight from our /api/toll route
            console.log("TollGuru raw response:", JSON.stringify(data, null, 2));

            if (!res.ok) {
                throw new Error(data?.error ?? "Failed to fetch toll data");
            }

            // TollGuru returns a "routes" array — could be 1 or more options.
            const routes = data?.routes ?? [];

            // TEMP DEBUG: how many routes came back, and a quick summary of each
            console.log(
                "Route count:",
                routes.length,
                routes.map((r: any) => ({
                    name: r.summary?.name,
                    tollCount: r.tolls?.length,
                }))
            );

            if (routes.length === 0) {
                throw new Error("No route found between these locations");
            }

            setRouteChoices(routes);
            setSelectedRouteIndex(0);

            // If TollGuru only gave one route, build the table right away.
            // If there are multiple, the picker UI calls buildFromRoute()
            // once the user clicks one.
            buildFromRoute(routes[0]);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
            setLoading(false);
        }
    };


    // Distributes each toll entry across the user-selected statement date range,
    // so row N falls somewhere between statementFrom and statementTo.
    function generateStatementDate(from: string, to: string, index: number, total: number): Date {
        const start = new Date(from);
        const end = new Date(to);
        const totalMs = Math.max(end.getTime() - start.getTime(), 0);
        const step = total > 1 ? totalMs / (total - 1) : 0;
        const date = new Date(start.getTime() + step * index);

        // Stagger a plausible time-of-day per row instead of midnight for every entry
        const hours = 8 + ((index * 3) % 12);
        const minutes = (index * 17) % 60;
        date.setHours(hours, minutes, 0, 0);

        return date;
    }
    function generateAutoOpeningBalance(truckNumber: string): number {
        // Deterministic pseudo-random balance seeded by truck number,
        // so the same vehicle always gets the same "auto" starting balance
        // instead of a different random number every time you recalculate.
        const seed = truckNumber.trim().toUpperCase() || "DEFAULT";
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
            hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
        }
        // Map hash to a realistic FASTag balance range, e.g. ₹5,000–₹25,000
        const min = 5000;
        const max = 25000;
        return min + (hash % (max - min));
    }



const handlePrintPDF = async () => {
  setPdfLoading(true);
  try {
    const creditRes = await fetch("/api/user/deduct-credit", { method: "POST" });
    const creditData = await creditRes.json();
    if (!creditRes.ok) {
      alert(creditData?.error ?? "Not enough credit to download this PDF.");
      return;
    }
    loadAccount(); // refresh balance pill

    await exportPdfElement(`FASTag_Statement_${formData.truckNumber}.pdf`);

    try {
      const saveRes = await fetch("/api/trips/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formData, summary, tollItems: tollPlazas }),
      });
      if (!saveRes.ok) {
        const err = await saveRes.json().catch(() => null);
        console.error("Trip save failed:", err?.error);
      }
    } catch (saveErr) {
      console.error("Trip save request failed:", saveErr);
    }
  } catch {
    alert("Could not generate the PDF. Try again.");
  } finally {
    setPdfLoading(false);
  }
};

const handleGenerateStatement = async () => {
        setStatementError(null);

        // Validate BEFORE spending credit
        if (!formData.truckNumber?.trim()) {
            setStatementError("Please enter a truck number before generating a statement.");
            return;
        }
        //   const truckNumberPattern = /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}$/i; // adjust to your real format
        //   if (!truckNumberPattern.test(formData.truckNumber.trim())) {
        //     setStatementError("Truck number doesn't look valid. Please check and try again.");
        //     return;
        //   }
        if (!formData.statementFrom || !formData.statementTo) {
            setStatementError("Please select both a from and to date.");
            return;
        }
        if (formData.statementFrom > formData.statementTo) {
            setStatementError("'From' date must not be after 'To' date.");
            return;
        }

        setStatementLoading(true);
        try {
            const creditRes = await fetch("/api/user/deduct-credit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: 5, reason: "statement_pdf" }),
            });
            const creditData = await creditRes.json();
            if (!creditRes.ok) {
                setStatementError(creditData?.error ?? "Not enough credit to generate this statement.");
                return;
            }
            loadAccount(); // refresh balance pill

            const params = new URLSearchParams({
                truckNumber: formData.truckNumber.trim(),
                from: formData.statementFrom,
                to: formData.statementTo,
            });
            const rangeRes = await fetch(`/api/trips/range?${params.toString()}`);
            const rangeData = await rangeRes.json();
            if (!rangeRes.ok) {
                setStatementError(rangeData?.error ?? "Could not fetch trips for this range.");
                return;
            }

            const trips: TripRecord[] = rangeData.trips ?? [];
            if (trips.length === 0) {
                setStatementError(
                    `No saved trips found for ${formData.truckNumber.trim().toUpperCase()} between ${formData.statementFrom} and ${formData.statementTo}. Try a wider date range.`
                );
                return;
            }

            const mergedTollItems: TollItem[] = trips.flatMap((trip) =>
                trip.tollItems.map((item) => ({
                    ...item,
                    timestampDate: item.timestampDate ? new Date(item.timestampDate) : null,
                }))
            );

            const mergedSummary: RouteSummary = {
                ...trips[trips.length - 1].summary,
                totalToll: trips.reduce((sum, t) => sum + (t.summary.totalToll ?? 0), 0),
                plazaCount: mergedTollItems.length,
                routeName: `Statement — ${formData.truckNumber} (${formData.statementFrom} to ${formData.statementTo})`,
            };

            setPdfRenderData({
                formData: { ...formData, from: formData.statementFrom, to: formData.statementTo },
                summary: mergedSummary,
                tollItems: mergedTollItems,
                dateLabel: `${formatDisplayDate(formData.statementFrom)} - ${formatDisplayDate(formData.statementTo)}`,
            });

            await new Promise((resolve) => requestAnimationFrame(resolve));

            await exportPdfElement(
                `FASTag_Statement_${formData.truckNumber}_${formData.statementFrom}_to_${formData.statementTo}.pdf`
            );
        } catch (err) {
            console.error("Statement generation error:", err);
            setStatementError("Something went wrong while generating the statement. Please try again.");
        } finally {
            setPdfRenderData(null);
            setStatementLoading(false);
        }
    };
    // ⚠️ THIS ENTIRE BLOCK BELOW IS LEFTOVER — duplicate, unguarded

    const displayFormData = pdfRenderData?.formData ?? formData;
    const displaySummary = pdfRenderData?.summary ?? summary;
    const displayTollPlazas = pdfRenderData?.tollItems ?? tollPlazas;
    // NEW — add this near your other derived values, before the return:
    const displayDateLabel = pdfRenderData?.dateLabel
        ?? (formData.statementFrom && formData.statementTo
            ? `${formatDisplayDate(formData.statementFrom)} - ${formatDisplayDate(formData.statementTo)}`
            : formatDisplayDate(formData.tripDate));
    return (
        <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 font-sans text-gray-800">
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Top Balance Card Header */}
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Calculate Toll</h1>
                        <p className="text-sm text-gray-500">Enter your trip and get instant toll costs.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        {account?.role !== "admin" && (
                            <div className="bg-white border border-gray-200 px-4 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                                <span className="p-1 bg-indigo-50 text-indigo-600 rounded-lg">
                                    <Coins size={16} />
                                </span>
                                <span className="font-semibold text-slate-800">
                                    {account ? `₹${account.credits}` : "—"}
                                </span>
                            </div>
                        )}
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-1.5 px-3 py-2.5 bg-white border border-gray-200 text-sm text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 rounded-xl transition shadow-sm"
                        >
                            <LogOut size={16} />
                        </button>
                    </div>
                </div>

                {/* FORM INPUT SECTION */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-6">
                    {/* From - To */}
                    <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
                        <div className="md:col-span-5 relative">
                            <label className="text-xs font-semibold text-gray-600 mb-1 block">From</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-3 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    value={formData.from}
                                    onChange={(e) => setFormData({ ...formData, from: e.target.value })}
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm font-medium"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-1 flex justify-center pt-4">
                            <button
                                type="button"
                                onClick={() =>
                                    setFormData((prev) => ({ ...prev, from: prev.to, to: prev.from }))
                                }
                                className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
                            >
                                <ArrowUpDown size={16} className="text-gray-600" />
                            </button>
                        </div>

                        <div className="md:col-span-5">
                            <label className="text-xs font-semibold text-gray-600 mb-1 block">To</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-3 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    value={formData.to}
                                    onChange={(e) => setFormData({ ...formData, to: e.target.value })}
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm font-medium"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Vehicle & Route */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-semibold text-gray-600 mb-1 block">Vehicle Type</label>
                            <div className="relative">
                                <select
                                    value={formData.vehicleType}
                                    onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm font-medium"
                                >
                                    <option>Car / Jeep / Van</option>
                                    <option>LCV / Mini Bus</option>
                                    <option>Bus (2 Axle)</option>
                                    <option>Bus (3 Axle)</option>
                                    <option>Truck (2 Axle)</option>
                                    <option>3 Axle Commercial</option>
                                    <option>Truck (4 Axle)</option>
                                    <option>Truck (5 Axle)</option>
                                    <option>Truck (6 Axle)</option>
                                    <option>Truck (7 Axle / MAV)</option>
                                </select>
                                <ChevronDown className="absolute right-3 top-3 text-gray-400 pointer-events-none" size={18} />
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-gray-600 mb-1 block">Route / Expressway</label>
                            <div className="relative">
                                <select
                                    value={formData.route}
                                    onChange={(e) => setFormData({ ...formData, route: e.target.value })}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm font-medium"
                                >
                                    <option>Auto (best coverage)</option>
                                    <option>Samruddhi Mahamarg</option>
                                    <option>NHAI Standard</option>
                                </select>
                                <ChevronDown className="absolute right-3 top-3 text-gray-400 pointer-events-none" size={18} />
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1">
                                Shows expressways relevant to this city pair. Auto works for every NH route via NHAI.
                            </p>
                        </div>
                    </div>

                    {/* PDF Details Section */}
                    <div className="bg-[#F8FAFC] border border-slate-100 rounded-2xl p-5 space-y-4">
                        <div className="flex items-center gap-2 text-indigo-600 font-medium text-sm">
                            <FileText size={16} />
                            <span>Details for PDF</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Truck Number</label>
                                <input
                                    type="text"
                                    value={formData.truckNumber}
                                    onChange={(e) => setFormData({ ...formData, truckNumber: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Owner Name</label>
                                <input
                                    type="text"
                                    value={formData.ownerName}
                                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Mobile</label>
                                <input
                                    type="text"
                                    placeholder="Optional"
                                    value={formData.mobile}
                                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">
                                    Trip Date (saved under this date)
                                </label>
                                <input
                                    type="date"
                                    value={formData.tripDate}
                                    onChange={(e) => setFormData({ ...formData, tripDate: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">
                                    Start Time (blank = random)
                                </label>
                                <input
                                    type="time"
                                    value={formData.startTime}
                                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">
                                    Average Speed (km/h)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    value={formData.avgSpeed}
                                    onChange={(e) => setFormData({ ...formData, avgSpeed: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Opening Balance (₹)</label>
                                <input
                                    type="text"
                                    placeholder="Auto (per vehicle)"
                                    value={formData.openingBalance}
                                    onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
                                />
                                {!formData.openingBalance && summary?.openingBalanceUsed != null && (
                                    <p className="text-[10px] text-gray-400 mt-1">
                                        Using auto balance: ₹{summary.openingBalanceUsed} (based on truck number)
                                    </p>
                                )}
                            </div>
                        </div>


                        <div className="bg-[#EEF2FF] border border-indigo-100 rounded-xl p-4 space-y-2">
                            <p className="text-xs font-medium text-indigo-700">
                                PDF statement range — includes all saved trips for this vehicle between these dates
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs text-gray-500 mb-1 block">From</label>
                                    <input
                                        type="date"
                                        value={formData.statementFrom}
                                        onChange={(e) => setFormData({ ...formData, statementFrom: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 mb-1 block">To</label>
                                    <input
                                        type="date"
                                        value={formData.statementTo}
                                        onChange={(e) => setFormData({ ...formData, statementTo: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm bg-white"
                                    />
                                </div>
                            </div>

                            {/* ADD THIS — statement generation trigger */}
                            <button
                                type="button"
                                onClick={handleGenerateStatement}
                                disabled={statementLoading}
                                className="w-full md:w-auto bg-[#5B47FB] hover:bg-indigo-700 disabled:opacity-60 text-white text-sm px-4 py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 transition"
                            >
                                <Printer size={16} />
                                <span>{statementLoading ? "Preparing statement..." : "Generate Statement PDF (₹5)"}</span>
                            </button>
                            {statementError && (
                                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2">
                                    {statementError}
                                </p>
                            )}
                        </div>

                        {/* Logo Uploads */}
                        {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Top-right logo 1</label>
                                <div className="border-2 border-dashed border-gray-200 rounded-xl p-3 text-center cursor-pointer hover:bg-gray-50 transition flex items-center justify-center gap-2 text-sm text-gray-500">
                                    <Upload size={16} />
                                    <span>Upload image</span>
                                </div>
                            </div>
                            {/* <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">Top-right logo 2</label>
                                <div className="border-2 border-dashed border-gray-200 rounded-xl p-3 text-center cursor-pointer hover:bg-gray-50 transition flex items-center justify-center gap-2 text-sm text-gray-500">
                                    <Upload size={16} />
                                    <span>Upload image</span>
                                </div>
                            </div> 
                        </div> */}
                    </div>

                    {/* Calculate Button */}
                    <button
                        type="button"
                        onClick={handleCalculate}
                        disabled={loading}
                        className="w-full md:w-auto px-6 py-3 bg-[#5B47FB] hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-indigo-100"
                    >
                        <Search size={18} />
                        <span>{loading ? "Calculating..." : "Calculate Toll"}</span>
                    </button>

                    {error && (
                        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2">
                            {error}
                        </p>
                    )}
                </div>

                {/* TOLL CALCULATION RESULTS */}
                {routeChoices.length > 0 && (
                    <div className="...">
                        <div className="space-y-6">
                            {/* Cards Header */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="text-xs text-gray-400 font-medium mb-1">Distance</div>
                                    <div className="text-xl font-bold text-slate-800">{summary?.distance ?? "—"}</div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="text-xs text-gray-400 font-medium mb-1">Est. Arrival</div>
                                    <div className="text-sm font-bold text-slate-800">{summary?.estimatedArrival ?? "—"}</div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="text-xs text-gray-400 font-medium mb-1">Duration</div>
                                    <div className="text-xl font-bold text-slate-800">{summary?.duration ?? "—"}</div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="text-xs text-gray-400 font-medium mb-1">Plazas</div>
                                    <div className="text-xl font-bold text-slate-800">{summary?.plazaCount ?? 0}</div>
                                </div>
                                <div className="bg-[#F5F3FF] p-4 rounded-2xl border border-indigo-100 shadow-sm">
                                    <div className="text-xs text-indigo-600 font-medium mb-1">Total Toll</div>
                                    <div className="text-xl font-bold text-indigo-700">₹{summary?.totalToll ?? 0}</div>
                                </div>
                            </div>

                            {/* Toll Plazas Table Card */}
                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                                    <div>
                                        <h3 className="text-base font-bold text-slate-800">
                                            {summary?.routeName ?? `${formData.from} to ${formData.to}`}
                                        </h3>
                                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
                                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                                            NHAI Live
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handlePrintPDF}
                                        disabled={pdfLoading}
                                        className="bg-[#5B47FB] hover:bg-indigo-700 disabled:opacity-60 text-white text-sm px-4 py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 transition"
                                    >
                                        <Printer size={16} />
                                        <span>{pdfLoading ? "Preparing PDF..." : "Print / Save as PDF (₹5)"}</span>
                                    </button>
                                </div>

                                {routeChoices.length > 1 && (
                                    <div className="mb-4 space-y-2">
                                        <p className="text-sm font-semibold text-gray-600">
                                            {routeChoices.length} routes available — showing:
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {routeChoices.map((route, idx) => (
                                                <button
                                                    key={idx}
                                                    onClick={() => {
                                                        setSelectedRouteIndex(idx);
                                                        buildFromRoute(route);
                                                    }}
                                                    className={`px-3 py-2 rounded-lg border text-sm text-left ${selectedRouteIndex === idx
                                                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                                                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                                        }`}
                                                >
                                                    <div className="font-semibold">
                                                        {route.summary?.name ?? `Route ${idx + 1}`}
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {route.tolls?.length ?? 0} tolls · ₹{route.costs?.tag ?? route.costs?.cash ?? 0}
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Table */}
                                <div className="overflow-x-auto">

                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-gray-100 text-xs font-semibold text-gray-400">
                                                <th className="py-3">Toll Plaza</th>
                                                <th className="py-3">Highway</th>
                                                <th className="py-3">Distance</th>
                                                <th className="py-3 text-right">Toll</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50 text-sm font-medium text-slate-700">
                                            {tollPlazas.map((plaza) => (
                                                <tr key={plaza.id} className="hover:bg-gray-50/50">
                                                    <td className="py-3.5 flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                                        {plaza.name}
                                                    </td>
                                                    <td className="py-3.5 text-gray-500">{plaza.highway}</td>
                                                    <td className="py-3.5 text-gray-500">{plaza.distance}</td>
                                                    <td className="py-3.5 text-right font-semibold">
                                                        {plaza.toll ? `₹${plaza.toll}` : "Included in total"}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* HIDDEN PDF TEMPLATE (rendered only when generating the PDF) */}
            <div
                id="pdf-template"
                className="hidden p-8 max-w-[800px] mx-auto font-sans"
                style={{ backgroundColor: "rgb(255,255,255)", color: "rgb(0,0,0)" }}
            >
                {/* PDF Top Header */}
                <div className="flex justify-between items-start mb-6">
                    <h2 className="text-xl font-bold uppercase tracking-tight" style={{ color: "rgb(0,0,0)" }}>
                        FASTAG ACCOUNT SUMMARY
                    </h2>
                    <div
                        className="flex items-center gap-3 rounded-xl px-4 py-2"
                        style={{ backgroundColor: "rgb(243,244,246)" }}
                    >
                        <img
                            src="/bank-logo.jpeg"
                            alt="Bank logo"
                            style={{ height: "28px", width: "auto" }}
                        />
                        <div style={{ width: "1px", height: "24px", backgroundColor: "rgb(203,213,225)" }} />
                        <img
                            src="/blackbuck-logo.jpeg"
                            alt="Company logo"
                            style={{ height: "auto", width: "90px" }}
                        />
                    </div>
                </div>

                {/* Customer Details */}
                <div className="space-y-1.5 text-sm font-medium mb-6">
                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Customer Name</span>
                        <span className="col-span-9 uppercase font-bold" style={{ color: "rgb(0,0,0)" }}>: {displayFormData.ownerName || "DURGESH VERMA"}</span>
                    </div>
                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Customer Mobile</span>
                        <span className="col-span-9" style={{ color: "rgb(0,0,0)" }}>: {displayFormData.mobile}</span>
                    </div>
                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Truck Number</span>
                        <span className="col-span-9 uppercase font-bold" style={{ color: "rgb(0,0,0)" }}>: {displayFormData.truckNumber || "NL01AK0501"}</span>
                    </div>
                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Truck Owner Name</span>
                        <span className="col-span-9 uppercase font-bold" style={{ color: "rgb(0,0,0)" }}>: {displayFormData.ownerName || "DURGESH VERMA"}</span>
                    </div>
                    {/*                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Route (From - To)</span>
                        <span className="col-span-9 uppercase font-bold" style={{ color: "rgb(0,0,0)" }}>: {formData.from} - {formData.to}</span>
                    </div>
                     */}
                    <div className="grid grid-cols-12">
                        <span className="col-span-3" style={{ color: "rgb(31,41,55)" }}>Statement Duration</span>
                        <span className="col-span-9 font-bold" style={{ color: "rgb(0,0,0)" }}> : {displayDateLabel}</span>                </div>
                </div>
                {/* Top Summary Table */}
                <table className="w-full border-collapse mb-6 text-sm" style={{ borderColor: "rgb(209,213,219)" }}>
                    <thead>
                        <tr style={{ backgroundColor: "rgb(229,238,245)" }}>

                            <th className="border py-1.5 px-3 font-semibold text-center w-1/2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)", verticalAlign: "middle" }}>
                                Credit (Recharge) in ₹
                            </th>
                            <th className="border py-1.5 px-3 font-semibold text-center w-1/2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)", verticalAlign: "middle" }}>
                                Debit (Swipe) in ₹
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>

                            <td className="border py-1.5 text-center" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)", verticalAlign: "middle" }}>0</td>
                            <td className="border py-1.5 text-center" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)", verticalAlign: "middle" }}>
                                {displaySummary?.totalToll ?? 0}
                            </td>
                        </tr>
                    </tbody>
                </table>

                {/* Detailed Transactions Table */}
                <table className="w-full border-collapse text-xs" style={{ borderColor: "rgb(209,213,219)" }}>
                    <thead>
                        <tr style={{ backgroundColor: "rgb(229,238,245)" }}>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Processing Time</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Transaction Time</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Nature (C/D)</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Amount</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Closing Balance</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Description</th>
                            <th className="border p-2 font-semibold" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Transaction ID</th>
                        </tr>
                    </thead>
                    <tbody className="text-center">
                        {displayTollPlazas.map((plaza, idx) => {
                            // Use the real, calculated toll-crossing time from buildFromRoute
                            // (start time + distance/speed) instead of a random statement-range date.
                            const txDate = plaza.timestampDate ?? new Date();
                            const processedDate = new Date(txDate.getTime() + 60000);

                            return (
                                <tr key={idx}>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(107,114,128)" }}>
                                        {processedDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                                        <br />
                                        {processedDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                                    </td>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(107,114,128)" }}>
                                        {txDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                                        <br />
                                        {txDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                                    </td>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>Debit</td>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>
                                        {plaza.toll ? `₹${plaza.toll}` : "—"}
                                    </td>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>
                                        {plaza.closingBalance !== null ? `₹${plaza.closingBalance}` : "—"}
                                    </td>
                                    <td className="border p-2 text-left" style={{ borderColor: "rgb(209,213,219)", color: "rgb(0,0,0)" }}>
                                        Toll Payment at {plaza.name} TollPlaza - {plaza.state}
                                    </td>
                                    <td className="border p-2" style={{ borderColor: "rgb(209,213,219)", color: "rgb(107,114,128)" }}>
                                        {plaza.transactionId}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>

    );
}