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

const generateBookingCode = (date, timeStr, currentQueue) => {
    const standardDate = getStandardDate(date);
    const parts = standardDate.split('-');
    const mmdd = `${parts[1]}${parts[2]}`;
    const cleanTime = timeStr.replace(/ AM| PM/g, '').replace(/:/g, '.').replace(/ - /g, '');
    return `${mmdd}-${cleanTime}-${currentQueue}`;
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

export default function BookingDashboard({ user, onLogout }) {
    const [activeTab, setActiveTab] = useState('book');
    const [selectedDate, setSelectedDate] = useState('අද (Today)');
    const [customDate, setCustomDate] = useState('');
    const [availableSlots, setAvailableSlots] = useState([]);
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [bookingStep, setBookingStep] = useState(1);

    const [patientType, setPatientType] = useState('new');
    const [patientName, setPatientName] = useState(user?.name || '');
    const [phone, setPhone] = useState(user?.phone || '');
    const [confirmedBooking, setConfirmedBooking] = useState(null);
    const [myBookingsList, setMyBookingsList] = useState([]);
    const [walkinMode, setWalkinMode] = useState(false);

    const refreshMyBookings = () => {
        if (user?.phone) {
            const allBookings = getBookings();
            setMyBookingsList(allBookings.filter(b => b.userPhone === user.phone));
        }
    };

    // Instantly sync if admin freezes a day or toggles walk-in mode in another tab
    useEffect(() => {
        refreshMyBookings();
        setWalkinMode(getWalkinMode());
        const syncData = () => {
            const actualDate = selectedDate === 'Custom' ? customDate : selectedDate;
            setAvailableSlots(getSlotsForDate(actualDate));
            refreshMyBookings();
            setWalkinMode(getWalkinMode());
        };
        window.addEventListener('storage', syncData);
        return () => window.removeEventListener('storage', syncData);
    }, [user, selectedDate, customDate]);

    // FIX FOR CRASH: Only update slots when date changes, NOT when bookingStep changes
    useEffect(() => {
        const actualDate = selectedDate === 'Custom' ? customDate : selectedDate;
        setAvailableSlots(getSlotsForDate(actualDate));
    }, [selectedDate, customDate]);

    const handleSlotClick = (slot) => {
        setSelectedSlot(slot);
        setBookingStep(2);
    };

    const handleBookingSubmit = (e) => {
        e.preventDefault();
        const actualDate = selectedDate === 'Custom' ? customDate : selectedDate;
        const queueNum = selectedSlot.booked + 1;
        const generatedCode = generateBookingCode(actualDate, selectedSlot.time, queueNum);

        const newBooking = {
            code: generatedCode,
            date: getStandardDate(actualDate), // ALWAYS Save Standard Date Form
            time: selectedSlot.time,
            name: patientName,
            userPhone: user.phone,
            contactPhone: phone,
            queue: queueNum
        };

        const allBookings = getBookings();
        allBookings.push(newBooking);
        localStorage.setItem(DB_BOOKINGS, JSON.stringify(allBookings));

        // Force sync for admin dashboard
        window.dispatchEvent(new Event('storage'));

        setConfirmedBooking(newBooking);
        refreshMyBookings();

        // Update local view so the counter increments immediately
        setAvailableSlots(getSlotsForDate(actualDate));
        setBookingStep(3);
    };

    const cancelBooking = (codeToRemove) => {
        if(window.confirm("මෙම වෙන්කිරීම අවලංගු කිරීමට ඔබට විශ්වාසද? (Are you sure you want to cancel this booking?)")) {
            const allBookings = getBookings();
            const updatedBookings = allBookings.filter(b => b.code !== codeToRemove);
            localStorage.setItem(DB_BOOKINGS, JSON.stringify(updatedBookings));
            window.dispatchEvent(new Event('storage'));

            refreshMyBookings();
            const actualDate = selectedDate === 'Custom' ? customDate : selectedDate;
            setAvailableSlots(getSlotsForDate(actualDate));
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-zinc-50 via-zinc-100 to-zinc-200 font-sans pb-12 overflow-hidden relative">
            <div className="fixed inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none"></div>

            <div className="relative z-10 bg-gradient-to-r from-zinc-900 via-zinc-800 to-red-950 text-white p-4 md:p-8 shadow-2xl border-b-4 border-red-600">
                <div className="max-w-5xl mx-auto flex justify-end mb-4">
                    <div className="flex items-center gap-4 text-sm font-medium text-zinc-300">
                        <span>ආයුබෝවන්, {user?.name}</span>
                        <button onClick={onLogout} className="bg-red-700/50 hover:bg-red-600 px-4 py-1.5 rounded-lg border border-red-500/30 transition-colors text-white font-bold">
                            Log Out
                        </button>
                    </div>
                </div>

                <div className="max-w-5xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-5 w-full md:w-auto justify-center md:justify-start">
                        <img src="https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=256&q=80" alt="Doctor Prasanna" className="w-16 h-16 md:w-20 md:h-20 rounded-full border-4 border-white/20 shadow-xl object-cover" />
                        <div className="text-center md:text-left">
                            <h1 className="text-3xl font-extrabold tracking-tight drop-shadow-md">Dr. ප්‍රසන්න</h1>
                            <p className="text-red-200 text-sm font-medium mt-1 tracking-wide">සාම්ප්‍රදායික කැඩුම් බිඳුම් වෙදකම (Bone-Setting)</p>
                        </div>
                    </div>

                    <div className="flex gap-2 w-full md:w-auto bg-white/10 p-1.5 rounded-xl backdrop-blur-sm justify-center">
                        <button onClick={() => { setActiveTab('book'); setBookingStep(1); }} className={`flex-1 md:flex-none px-4 py-3 md:py-2.5 rounded-lg font-bold text-sm transition-all ${activeTab === 'book' ? 'bg-white text-red-800 scale-105 shadow-sm' : 'text-zinc-200 hover:bg-white/20'}`}>
                            වේලාවක් වෙන්කරන්න
                        </button>
                        <button onClick={() => setActiveTab('myBookings')} className={`flex-1 md:flex-none px-4 py-3 md:py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${activeTab === 'myBookings' ? 'bg-white text-red-800 scale-105 shadow-sm' : 'text-zinc-200 hover:bg-white/20'}`}>
                            මගේ වෙන්කිරීම්
                            <span className={`px-2 py-0.5 rounded-full text-xs ${activeTab === 'myBookings' ? 'bg-red-100 text-red-700' : 'bg-red-700 text-white'}`}>{myBookingsList.length}</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="relative z-10 max-w-5xl mx-auto p-4 md:p-8 w-full">
                {walkinMode && (
                    <div className="mb-6 bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 md:p-6 shadow-sm flex items-start gap-4 animate-fade-in">
                        <div className="shrink-0 w-10 h-10 bg-emerald-600 text-white rounded-full flex items-center justify-center text-xl">✓</div>
                        <p className="text-emerald-900 font-semibold leading-relaxed text-sm md:text-base">
                            දැනට මධ්‍යස්ථානයේ රෝගීන් අඩු බැවින්, ඔබ මේ වන විට මධ්‍යස්ථානයට පැමිණෙන්නේ නම් පූර්ව වෙන් කිරීමක් (booking) සිදු කිරීම අත්‍යවශ්‍ය නොවේ. (මෙම පණිවිඩය වෙබ් අඩවියේ ප්‍රදර්ශනය වන තුරු මෙය වලංගු වේ.)
                        </p>
                    </div>
                )}

                {/* VIEW: MY BOOKINGS */}
                {activeTab === 'myBookings' && (
                    <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-zinc-200 p-6 md:p-10 animate-fade-in">
                        <h2 className="text-2xl font-extrabold text-zinc-900 mb-8 border-b pb-4">මාගේ තහවුරු කළ වෙන්කිරීම් (My Appointments)</h2>

                        {myBookingsList.length === 0 ? (
                            <div className="text-center py-16 bg-zinc-50 rounded-2xl border-2 border-dashed border-zinc-300">
                                <p className="text-zinc-500 font-bold text-lg md:text-xl">ඔබට ඉදිරි වෙන්කිරීම් කිසිවක් නොමැත.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {myBookingsList.map((booking, index) => (
                                    <div key={index} className="relative bg-white rounded-2xl shadow-lg border border-zinc-200 overflow-hidden flex flex-col group hover:shadow-xl transition-shadow">
                                        <div className="bg-gradient-to-r from-red-700 to-red-900 text-white p-6 flex flex-col justify-center items-center text-center border-b-4 border-red-950/30">
                                            <p className="text-red-200 text-xs font-bold uppercase tracking-widest mb-1">අංකය (Code)</p>
                                            <p className="text-2xl font-extrabold tracking-wide text-center w-full break-words">{booking.code}</p>
                                        </div>
                                        <div className="p-6 flex flex-col justify-between bg-[radial-gradient(#f4f4f5_1px,transparent_1px)] [background-size:16px_16px] h-full">
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-start">
                                                    <div><p className="text-zinc-500 text-xs font-bold uppercase mb-1">දිනය (Date)</p><p className="font-extrabold text-zinc-900 text-lg">{booking.date}</p></div>
                                                    <div className="text-right"><p className="text-zinc-500 text-xs font-bold uppercase mb-1">වේලාව (Time)</p><p className="font-extrabold text-zinc-900 text-lg">{booking.time}</p></div>
                                                </div>
                                                <div className="inline-block w-full text-center bg-red-50 text-red-800 px-4 py-3 rounded-lg text-sm font-extrabold border border-red-200 shadow-inner">
                                                    ඔබගේ අංකය (Queue No): {booking.queue}
                                                </div>
                                            </div>
                                            <div className="mt-6 pt-4 border-t border-zinc-200 text-center">
                                                <button onClick={() => cancelBooking(booking.code)} className="w-full text-red-600 hover:text-white border border-red-200 hover:bg-red-600 font-bold px-4 py-3 rounded-lg text-sm transition-all shadow-sm">
                                                    අවලංගු කරන්න (Cancel Booking)
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* VIEW: BOOKING PROCESS */}
                {activeTab === 'book' && (
                    <div className="bg-white/95 backdrop-blur-xl p-6 md:p-10 rounded-3xl shadow-2xl border border-white">
                        {bookingStep === 1 && (
                            <div className="space-y-10 animate-fade-in w-full">
                                <div>
                                    <h2 className="text-xl font-bold text-zinc-900 mb-5 flex items-center gap-3">
                                        <span className="bg-red-100 text-red-700 w-8 h-8 rounded-full flex items-center justify-center text-sm font-black shadow-inner border border-red-200">1</span>
                                        දිනය තෝරන්න (Choose Date)
                                    </h2>
                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <button onClick={() => { setSelectedDate('අද (Today)'); setCustomDate(''); setSelectedSlot(null); }} className={`flex-1 px-4 py-4 rounded-xl font-bold transition-all border ${selectedDate === 'අද (Today)' ? 'bg-red-700 text-white border-red-800 shadow-md scale-[1.02]' : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'}`}>අද (Today)</button>
                                        <button onClick={() => { setSelectedDate('හෙට (Tomorrow)'); setCustomDate(''); setSelectedSlot(null); }} className={`flex-1 px-4 py-4 rounded-xl font-bold transition-all border ${selectedDate === 'හෙට (Tomorrow)' ? 'bg-red-700 text-white border-red-800 shadow-md scale-[1.02]' : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'}`}>හෙට (Tomorrow)</button>
                                        <div className="flex-1">
                                            <input type={selectedDate === 'Custom' || customDate ? "date" : "text"} placeholder="ඉදිරි දිනයක්... (Other)" onFocus={(e) => (e.target.type = "date")} onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }} value={customDate} onChange={(e) => { setCustomDate(e.target.value); setSelectedDate('Custom'); setSelectedSlot(null); }} className={`w-full h-full px-4 py-4 rounded-xl font-bold outline-none border transition-all cursor-pointer text-center sm:text-left ${selectedDate === 'Custom' ? 'bg-red-700 text-white border-red-800 shadow-md scale-[1.02]' : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100 placeholder:text-zinc-700'}`} />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-xl font-bold text-zinc-900 mb-6 flex items-center gap-3">
                                        <span className="bg-red-100 text-red-700 w-8 h-8 rounded-full flex items-center justify-center text-sm font-black shadow-inner border border-red-200">2</span>
                                        වේලාවක් තෝරන්න (Select Time)
                                    </h2>
                                    {['Morning', 'Afternoon', 'Evening'].map((period) => {
                                        const periodSinhala = period === 'Morning' ? 'උදෑසන (Morning)' : period === 'Afternoon' ? 'දහවල් (Afternoon)' : 'සවස (Evening)';
                                        return (
                                            <div key={period} className="mb-8 bg-zinc-50/80 p-5 rounded-2xl border border-zinc-200 shadow-sm">
                                                <h3 className="text-lg font-black text-red-800 mb-4 tracking-wide border-b border-zinc-200 pb-2">{periodSinhala}</h3>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                    {availableSlots.filter(s => s.period === period).map((slot, i) => {
                                                        const isFull = slot.booked >= slot.max;
                                                        const isLocked = slot.isFrozen;
                                                        const isDisabled = isFull || isLocked;

                                                        return (
                                                            <button key={i} disabled={isDisabled} onClick={() => handleSlotClick(slot)} className={`p-4 rounded-xl border-2 text-left transition-all group ${isDisabled ? 'bg-zinc-100 border-zinc-200 opacity-60' : 'bg-white border-zinc-200 hover:border-red-500 hover:shadow-lg'}`}>
                                                                <div className="font-extrabold text-zinc-900 mb-2 text-lg">{slot.time}</div>
                                                                <div className="flex justify-between items-center text-sm font-bold">
                                  <span className={isDisabled ? 'text-red-500' : 'text-emerald-600 group-hover:text-red-600'}>
                                    {isLocked ? 'අවලංගුයි (Frozen)' : isFull ? 'පිරී ඇත (Full)' : 'වෙන්කරන්න (Book)'}
                                  </span>
                                                                    <span className={`px-2.5 py-1 rounded-md text-xs border ${isDisabled ? 'bg-red-50 text-red-700 border-red-100' : 'bg-zinc-100 text-zinc-700 border-zinc-200'}`}>{slot.booked}/{slot.max}</span>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {bookingStep === 2 && selectedSlot && (
                            <form onSubmit={handleBookingSubmit} className="space-y-6 animate-fade-in max-w-2xl mx-auto">
                                <div className="bg-red-50 p-6 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 border-2 border-red-100 shadow-sm">
                                    <div>
                                        <p className="text-sm text-red-800 font-bold mb-1 uppercase tracking-wider">තෝරාගත් වේලාව</p>
                                        <p className="text-xl font-extrabold text-red-950">{selectedDate === 'Custom' ? customDate : selectedDate} <br className="md:hidden"/> {selectedSlot.time}</p>
                                    </div>
                                    <button type="button" onClick={() => setBookingStep(1)} className="w-full md:w-auto text-red-700 font-bold text-sm bg-white px-5 py-3 rounded-lg shadow-sm border border-red-200 hover:bg-red-700 hover:text-white transition-colors">වෙනස් කරන්න (Change)</button>
                                </div>
                                <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4 bg-zinc-50 p-3 rounded-2xl border border-zinc-200">
                                    <label className="flex-1 flex items-center space-x-3 cursor-pointer bg-white px-5 py-4 rounded-xl shadow-sm border border-zinc-100 hover:border-red-300 transition-all">
                                        <input type="radio" checked={patientType === 'new'} onChange={() => setPatientType('new')} className="w-5 h-5 text-red-600 focus:ring-red-600" />
                                        <span className="font-bold text-zinc-800">නව රෝගියෙක් (New)</span>
                                    </label>
                                    <label className="flex-1 flex items-center space-x-3 cursor-pointer bg-white px-5 py-4 rounded-xl shadow-sm border border-zinc-100 hover:border-red-300 transition-all">
                                        <input type="radio" checked={patientType === 'old'} onChange={() => setPatientType('old')} className="w-5 h-5 text-red-600 focus:ring-red-600" />
                                        <span className="font-bold text-zinc-800">පැරණි රෝගියෙක් (Returning)</span>
                                    </label>
                                </div>
                                <div className="space-y-5">
                                    <div>
                                        <label className="block text-sm font-bold text-zinc-700 mb-2">රෝගියාගේ සම්පූර්ණ නම (Patient Name)</label>
                                        <input type="text" required value={patientName} onChange={(e) => setPatientName(e.target.value)} className="w-full px-5 py-4 bg-zinc-50 border border-zinc-300 rounded-xl outline-none focus:ring-2 focus:ring-red-600 text-zinc-900 font-bold text-lg shadow-inner" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-zinc-700 mb-2">දුරකථන අංකය (Phone Number)</label>
                                        <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-5 py-4 bg-zinc-50 border border-zinc-300 rounded-xl outline-none focus:ring-2 focus:ring-red-600 text-zinc-900 font-bold text-lg shadow-inner" />
                                    </div>
                                </div>
                                <button type="submit" className="w-full bg-red-700 hover:bg-red-800 text-white font-extrabold text-xl py-5 rounded-2xl shadow-xl hover:-translate-y-1 transition-all">වේලාව තහවුරු කරන්න (Confirm)</button>
                            </form>
                        )}

                        {bookingStep === 3 && confirmedBooking && (
                            <div className="text-center py-12 animate-fade-in max-w-lg mx-auto w-full">
                                <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner border-4 border-white"><svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7"></path></svg></div>

                                <h2 className="text-4xl font-extrabold text-zinc-900 mb-2">සාර්ථකයි!</h2>

                                <div className="bg-zinc-50 border-2 border-red-200 rounded-3xl p-6 md:p-8 my-10 relative overflow-hidden shadow-xl w-full">
                                    <div className="absolute top-0 left-0 w-full h-2 bg-red-600"></div>

                                    <p className="text-zinc-500 font-bold text-sm uppercase mb-2">ඔබගේ දිනය හා වේලාව</p>
                                    <p className="text-xl md:text-2xl font-black text-zinc-900 mb-6">{confirmedBooking.date} <br/> {confirmedBooking.time}</p>

                                    <div className="bg-red-100 border-2 border-red-300 rounded-2xl p-4 shadow-inner w-full overflow-hidden">
                                        <p className="text-red-800 font-bold text-sm uppercase mb-2">ඔබගේ වෙන්කිරීමේ අංකය</p>
                                        <p className="text-2xl sm:text-3xl font-black text-red-700 tracking-wide md:tracking-widest break-words">{confirmedBooking.code}</p>
                                    </div>
                                </div>

                                <div className="bg-red-50 text-red-900 font-semibold leading-relaxed mb-10 text-base border border-red-200 p-6 rounded-2xl text-left md:text-center">
                                    <p className="mb-3">
                                        ඔබට පැමිණීමට නොහැකි නම් කරුණාකර <strong className="text-red-700 border-b border-red-700">මගේ වෙන්කිරීම් (My Appointments)</strong> වෙත ගොස් වේලාව අවලංගු කරන්න.
                                    </p>
                                    <p className="font-bold text-zinc-900 mt-4 text-lg bg-white inline-block px-4 py-2 rounded-xl shadow-sm border border-red-100 w-full md:w-auto text-center">
                                        වෛද්‍යතුමා අමතන්න: <span className="text-red-700 block md:inline mt-1 md:mt-0">077 681 6197</span>
                                    </p>
                                </div>

                                <div className="flex flex-col gap-4">
                                    <button onClick={() => setActiveTab('myBookings')} className="w-full bg-red-700 text-white font-extrabold px-8 py-4 rounded-xl hover:bg-red-800 shadow-xl hover:-translate-y-1 transition-all">
                                        මගේ වෙන්කිරීම් පෙන්වන්න
                                    </button>
                                    <button onClick={() => { setBookingStep(1); setPatientName(user?.name || ''); setPhone(user?.phone || ''); setSelectedSlot(null); }} className="w-full bg-zinc-100 text-zinc-800 font-extrabold px-8 py-4 rounded-xl hover:bg-zinc-200 border border-zinc-300 transition-colors">
                                        නව වේලාවක් (Book Another)
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}