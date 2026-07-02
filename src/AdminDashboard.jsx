import { useState, useEffect } from 'react';

// ==========================================
// UNIFIED DATABASE HANDLERS
// ==========================================
const DB_BOOKINGS = 'clinic_all_bookings';
const DB_FROZEN_DATES = 'clinic_frozen_dates';
const DB_FROZEN_SLOTS = 'clinic_frozen_slots';
const DB_WALKIN_MODE = 'clinic_walkin_mode';

const getBookings = () => JSON.parse(localStorage.getItem(DB_BOOKINGS)) || [];
const getFrozenDates = () => JSON.parse(localStorage.getItem(DB_FROZEN_DATES)) || [];
const getFrozenSlots = () => JSON.parse(localStorage.getItem(DB_FROZEN_SLOTS)) || [];
const getWalkinMode = () => JSON.parse(localStorage.getItem(DB_WALKIN_MODE)) || false;

// STANDARDIZES DATES SO ADMIN AND PATIENT ALWAYS MATCH IN DATABASE
const getStandardDate = (dateStr) => {
    const d = new Date();
    if (dateStr === 'අද (Today)') {
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }
    if (dateStr === 'හෙට (Tomorrow)') {
        d.setDate(d.getDate() + 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }
    return dateStr; // For Custom dates like YYYY-MM-DD
};

const getSlotsForDate = (displayDate) => {
    const standardDate = getStandardDate(displayDate);
    const slots = [];
    const allBookings = getBookings();
    const frozenDates = getFrozenDates();
    const frozenSlots = getFrozenSlots();

    const isDateFrozen = frozenDates.includes(standardDate);
    const bookingsForDate = allBookings.filter(b => b.date === standardDate);

    let currentHour = 7;
    let currentMinute = 0;

    while (currentHour < 23) {
        const formatTime = (h, m) => {
            const ampm = h >= 12 ? 'PM' : 'AM';
            return `${(h % 12 || 12) < 10 ? `0${h % 12 || 12}` : h % 12 || 12}:${m === 0 ? '00' : '30'} ${ampm}`;
        };

        const startTime = formatTime(currentHour, currentMinute);
        let nextMinute = currentMinute + 30;
        let nextHour = currentHour;
        if (nextMinute === 60) { nextMinute = 0; nextHour += 1; }
        const endTime = formatTime(nextHour, nextMinute);

        const timeStr = `${startTime} - ${endTime}`;
        const bookedCount = bookingsForDate.filter(b => b.time === timeStr).length;
        const isSlotFrozen = isDateFrozen || frozenSlots.includes(`${standardDate}|${timeStr}`);

        slots.push({
            time: timeStr,
            booked: bookedCount,
            max: 5,
            isFrozen: isSlotFrozen,
            period: currentHour < 12 ? 'Morning' : currentHour < 16 ? 'Afternoon' : 'Evening'
        });

        currentHour = nextHour;
        currentMinute = nextMinute;
    }
    return slots;
};

export default function AdminDashboard({ onLogout }) {
    const [adminDate, setAdminDate] = useState('අද (Today)');
    const [slots, setSlots] = useState([]);
    const [todayBookings, setTodayBookings] = useState([]);
    const [freezeDateInput, setFreezeDateInput] = useState('');
    const [walkinMode, setWalkinMode] = useState(false);

    const refreshDashboard = () => {
        setSlots(getSlotsForDate(adminDate));
        const all = getBookings();
        setTodayBookings(all.filter(b => b.date === getStandardDate(adminDate)));
        setWalkinMode(getWalkinMode());
    };

    // Instantly sync if patient makes a booking in another tab
    useEffect(() => {
        refreshDashboard();
        const syncData = () => refreshDashboard();
        window.addEventListener('storage', syncData);
        return () => window.removeEventListener('storage', syncData);
    }, [adminDate]);

    // Toggle freeze/unfreeze for a single slot.
    // Blocked while the whole day is frozen — manage the day toggle instead.
    const toggleFreezeSlot = (time) => {
        const standardDate = getStandardDate(adminDate);
        const frozenDates = getFrozenDates();

        if (frozenDates.includes(standardDate)) {
            alert('This entire day is frozen. Unfreeze the day first to manage individual slots.');
            return;
        }

        let frozen = getFrozenSlots();
        const key = `${standardDate}|${time}`;

        if (frozen.includes(key)) {
            frozen = frozen.filter(k => k !== key);
        } else {
            frozen.push(key);
        }
        localStorage.setItem(DB_FROZEN_SLOTS, JSON.stringify(frozen));
        window.dispatchEvent(new Event('storage'));
        refreshDashboard();
    };

    // Freeze OR unfreeze a whole date.
    const toggleFreezeDate = (date) => {
        let dates = getFrozenDates();
        const isCurrentlyFrozen = dates.includes(date);

        dates = isCurrentlyFrozen ? dates.filter(d => d !== date) : [...dates, date];
        localStorage.setItem(DB_FROZEN_DATES, JSON.stringify(dates));
        window.dispatchEvent(new Event('storage'));

        alert(isCurrentlyFrozen
            ? `${date} has been unfrozen. Patients can book on this day again.`
            : `${date} has been frozen. Patients cannot book on this day.`);

        refreshDashboard();
    };

    const handleDateFreeze = () => {
        if (!freezeDateInput) return alert("Please select a date from the calendar to freeze.");
        const dates = getFrozenDates();
        if (dates.includes(freezeDateInput)) {
            alert(`That date is already frozen!`);
            setFreezeDateInput('');
            return;
        }
        toggleFreezeDate(freezeDateInput);
        setFreezeDateInput('');
    };

    const toggleWalkinMode = () => {
        const newValue = !walkinMode;
        localStorage.setItem(DB_WALKIN_MODE, JSON.stringify(newValue));
        window.dispatchEvent(new Event('storage'));
        setWalkinMode(newValue);
    };

    const totalBookings = todayBookings.length;
    const frozenCount = slots.filter(s => s.isFrozen).length;
    const currentStandardDate = getStandardDate(adminDate);
    const isViewingDateFrozen = getFrozenDates().includes(currentStandardDate);

    return (
        <div className="min-h-screen bg-zinc-50 font-sans pb-12">
            <nav className="bg-zinc-950 text-white p-4 shadow-xl sticky top-0 z-50 border-b-4 border-red-700">
                <div className="max-w-7xl mx-auto flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-red-700 rounded-full flex items-center justify-center font-bold">Dr</div>
                        <h1 className="text-xl font-bold tracking-wide">Command Center</h1>
                    </div>
                    <button onClick={onLogout} className="text-zinc-400 hover:text-white text-sm font-bold transition-colors">Log Out</button>
                </div>
            </nav>

            <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-8">

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="bg-white p-5 rounded-2xl shadow-sm border border-zinc-200 border-l-4 border-l-red-600">
                        <p className="text-sm font-bold text-zinc-500 uppercase">Bookings ({adminDate})</p>
                        <h3 className="text-3xl font-extrabold text-zinc-900 mt-1">{totalBookings}</h3>
                    </div>
                    <div className="bg-white p-5 rounded-2xl shadow-sm border border-zinc-200 border-l-4 border-l-amber-500">
                        <p className="text-sm font-bold text-zinc-500 uppercase">Frozen Slots</p>
                        <h3 className="text-3xl font-extrabold text-zinc-900 mt-1">{frozenCount}</h3>
                    </div>
                    <div className="bg-zinc-900 text-white p-5 rounded-2xl shadow-sm border border-zinc-800 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-bold text-zinc-400 uppercase">Viewing Schedule</p>
                            <select value={adminDate} onChange={(e) => setAdminDate(e.target.value)} className="mt-1 bg-transparent text-xl font-extrabold outline-none cursor-pointer">
                                <option className="text-black" value="අද (Today)">අද (Today)</option>
                                <option className="text-black" value="හෙට (Tomorrow)">හෙට (Tomorrow)</option>
                            </select>
                        </div>
                        <button onClick={refreshDashboard} className="bg-red-700 p-2 rounded-lg hover:bg-red-600">↻</button>
                    </div>
                </div>

                <div className={`rounded-2xl shadow-lg border p-6 transition-all ${walkinMode ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-zinc-200'}`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-extrabold text-zinc-900 mb-1 flex items-center gap-2">
                                📢 Walk-in Announcement
                            </h2>
                            <p className="text-sm text-zinc-500 max-w-xl">
                                Turn this ON when patient volume is low. A banner appears instantly on the patient dashboard telling people booking isn't required if they're already coming in.
                            </p>
                        </div>
                        <button
                            onClick={toggleWalkinMode}
                            className={`shrink-0 flex items-center gap-3 px-5 py-3 rounded-xl font-bold transition-all ${walkinMode ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-zinc-900 text-white hover:bg-black'}`}
                        >
                            <span className={`w-3 h-3 rounded-full ${walkinMode ? 'bg-white animate-pulse' : 'bg-zinc-500'}`}></span>
                            {walkinMode ? 'ON — Showing to Patients' : 'OFF — Hidden'}
                        </button>
                    </div>
                    {walkinMode && (
                        <div className="mt-4 bg-white/70 border border-emerald-200 rounded-xl p-4 text-sm text-emerald-900 font-medium">
                            දැනට මධ්‍යස්ථානයේ රෝගීන් අඩු බැවින්, ඔබ මේ වන විට මධ්‍යස්ථානයට පැමිණෙන්නේ නම් පූර්ව වෙන් කිරීමක් (booking) සිදු කිරීම අත්‍යවශ්‍ය නොවේ.
                        </div>
                    )}
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-zinc-200 p-6">
                    <h2 className="text-2xl font-extrabold text-zinc-900 mb-6 flex items-center gap-2">Smart Schedule Controls</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="bg-zinc-50 p-6 rounded-xl border border-zinc-200">
                            <h3 className="font-bold text-zinc-800 mb-2">Block Entire Date</h3>
                            <p className="text-sm text-zinc-500 mb-4">Choose a specific date to freeze entirely.</p>
                            <div className="flex gap-2">
                                <input type="date" value={freezeDateInput} onChange={(e) => setFreezeDateInput(e.target.value)} className="flex-1 p-3 rounded-lg border border-zinc-300 font-bold outline-none focus:ring-2 focus:ring-red-600" />
                                <button onClick={handleDateFreeze} className="bg-zinc-900 hover:bg-black text-white font-bold px-6 rounded-lg transition-colors">Freeze Date</button>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-xl border border-zinc-200 overflow-y-auto max-h-48">
                            <h3 className="font-bold text-zinc-800 mb-2">Currently Frozen Dates</h3>
                            {getFrozenDates().length === 0 ? (
                                <p className="text-sm text-zinc-400">No dates are currently frozen.</p>
                            ) : (
                                <ul className="text-sm font-bold text-red-600 space-y-2">
                                    {getFrozenDates().map(d => (
                                        <li key={d} className="flex items-center justify-between gap-2">
                                            <span>🔒 {d}</span>
                                            <button
                                                onClick={() => toggleFreezeDate(d)}
                                                className="bg-zinc-200 hover:bg-zinc-300 text-zinc-800 text-xs font-bold px-3 py-1 rounded transition-colors"
                                            >
                                                Unfreeze
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-zinc-200 p-6">
                    <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                        <h2 className="text-2xl font-extrabold text-zinc-900">Schedule for {adminDate}</h2>
                        {isViewingDateFrozen && (
                            <button
                                onClick={() => toggleFreezeDate(currentStandardDate)}
                                className="bg-red-700 hover:bg-red-800 text-white font-bold px-4 py-2 rounded-lg text-sm transition-colors"
                            >
                                🔓 Unfreeze Entire Day
                            </button>
                        )}
                    </div>

                    {isViewingDateFrozen && (
                        <div className="mb-6 bg-amber-50 border border-amber-300 rounded-xl p-4">
                            <p className="font-bold text-amber-800">This entire day is frozen.</p>
                            <p className="text-sm text-amber-700">All slots below are locked because the whole day is frozen — not individually. Use "Unfreeze Entire Day" above to release them all at once.</p>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {slots.map((slot, idx) => {
                            const isFullyBooked = slot.booked >= slot.max;
                            const isFrozen = slot.isFrozen;
                            const patientsInSlot = todayBookings.filter(b => b.time === slot.time);

                            return (
                                <div key={idx} className={`p-4 rounded-xl border-2 transition-all flex flex-col justify-between ${isFrozen ? 'bg-zinc-100 border-zinc-300' : isFullyBooked ? 'bg-red-50 border-red-200' : 'bg-white border-zinc-200'}`}>
                                    <div className="flex justify-between items-start mb-3">
                                        <div className={`font-bold ${isFrozen ? 'text-zinc-500 line-through' : 'text-zinc-900'}`}>{slot.time}</div>
                                        <button
                                            onClick={() => toggleFreezeSlot(slot.time)}
                                            disabled={isViewingDateFrozen}
                                            title={isViewingDateFrozen ? 'Unfreeze the entire day first' : ''}
                                            className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                                                isViewingDateFrozen
                                                    ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                                                    : isFrozen
                                                        ? 'bg-zinc-300 text-zinc-800 hover:bg-zinc-400'
                                                        : 'bg-zinc-900 text-white hover:bg-black'
                                            }`}
                                        >
                                            {isFrozen ? 'Unfreeze' : 'Freeze'}
                                        </button>
                                    </div>
                                    <div className="flex items-center justify-between text-sm font-semibold mb-2">
                    <span className={`${isFrozen ? 'text-red-600' : isFullyBooked ? 'text-red-600' : 'text-emerald-600'}`}>
                      {isFrozen ? 'Locked' : isFullyBooked ? 'Full' : 'Available'}
                    </span>
                                        <span className="bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded text-xs">
                      {slot.booked}/{slot.max} Booked
                    </span>
                                    </div>
                                    {patientsInSlot.length > 0 && (
                                        <div className="mt-2 pt-2 border-t border-zinc-200/50 space-y-1">
                                            {patientsInSlot.map((p, i) => (
                                                <div key={i} className="text-xs font-bold text-zinc-700 bg-zinc-200/50 p-1 rounded flex justify-between">
                                                    <span>{p.name}</span>
                                                    <span className="text-zinc-500">{p.contactPhone}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}