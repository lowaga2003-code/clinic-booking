import { useState } from 'react';
import BookingDashboard from './BookingDashboard';
import AdminDashboard from './AdminDashboard';

export default function App() {
  const [isLogin, setIsLogin] = useState(true);
  const [phone, setPhone] = useState(''); // Replaced nic with phone
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });

  // Security States
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Admin Modal States
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // SECURED PATIENT LOGIN/REGISTER LOGIC
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Fetch mock database from browser storage
    const usersDB = JSON.parse(localStorage.getItem('clinicUsers')) || [];

    if (isLogin) {
      // LOGIN: Check if Phone and Password match exactly
      const user = usersDB.find(u => u.phone === phone && u.password === password);

      if (user) {
        setLoggedInUser(user);
        setIsAuthenticated(true);
        setMessage({ text: '', type: '' });
      } else {
        setMessage({ text: 'Invalid Phone Number or Password. Please try again.', type: 'error' });
      }
    } else {
      // REGISTER: Check if Phone already exists
      const userExists = usersDB.find(u => u.phone === phone);

      if (userExists) {
        setMessage({ text: 'This Phone Number is already registered. Please Sign In.', type: 'error' });
      } else {
        // Save new user to mock database
        const newUser = { phone, name, password };
        usersDB.push(newUser);
        localStorage.setItem('clinicUsers', JSON.stringify(usersDB));

        setMessage({ text: 'Account created successfully! Logging you in...', type: 'success' });
        setTimeout(() => {
          setLoggedInUser(newUser);
          setIsAuthenticated(true);
        }, 1200);
      }
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminUsername === 'prasanna' && adminPassword === 'PRAsanna..') {
      setIsAdmin(true);
      setShowAdminLogin(false);
    } else {
      alert("Incorrect Staff Credentials!");
      setAdminPassword('');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setLoggedInUser(null);
    setPhone(''); // Clears phone on logout
    setPassword('');
    setMessage({ text: '', type: '' });
  };

  if (isAdmin) return <AdminDashboard onLogout={() => setIsAdmin(false)} />;
  if (isAuthenticated) return <BookingDashboard user={loggedInUser} onLogout={handleLogout} />;

  return (
      <div className="relative min-h-screen bg-zinc-100 flex items-center justify-center p-4 font-sans overflow-hidden">

        {/* ADMIN LOGIN MODAL */}
        {showAdminLogin && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full border-t-4 border-red-700 animate-fade-in">
                <h2 className="text-2xl font-extrabold text-zinc-900 mb-2">Staff Access</h2>

                <form onSubmit={handleAdminLogin} className="mt-6">
                  <input type="text" required value={adminUsername} onChange={(e) => setAdminUsername(e.target.value)} placeholder="Username" className="w-full px-4 py-3.5 bg-zinc-50 border border-zinc-300 rounded-xl focus:ring-2 focus:ring-red-600 outline-none text-zinc-900 font-bold mb-4" />
                  <input type="password" required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Password" className="w-full px-4 py-3.5 bg-zinc-50 border border-zinc-300 rounded-xl focus:ring-2 focus:ring-red-600 outline-none text-zinc-900 font-bold mb-8" />
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setShowAdminLogin(false)} className="flex-1 bg-zinc-200 text-zinc-700 font-bold py-3 rounded-xl hover:bg-zinc-300">Cancel</button>
                    <button type="submit" className="flex-1 bg-red-700 text-white font-bold py-3 rounded-xl hover:bg-red-800 shadow-md">Login</button>
                  </div>
                </form>
              </div>
            </div>
        )}

        <div className="absolute top-4 right-4 z-50">
          <button onClick={() => { setShowAdminLogin(true); setAdminUsername(''); setAdminPassword(''); }} className="bg-white text-zinc-800 text-xs font-bold px-4 py-2 rounded-lg hover:bg-zinc-100 transition-colors shadow-sm border border-zinc-300">
            Staff Login
          </button>
        </div>

        {/* Clean Background Pattern */}
        <div className="absolute inset-0 z-0 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] [background-size:24px_24px] opacity-60"></div>

        {/* Main Professional Split Container */}
        <div className="relative z-10 max-w-4xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row border border-zinc-200">

          {/* LEFT SIDE: Professional Dark/Red Profile */}
          <div className="w-full md:w-5/12 bg-zinc-950 text-white p-10 flex flex-col items-center justify-center relative overflow-hidden border-r border-zinc-800">
            <div className="absolute top-0 right-0 w-64 h-64 bg-red-700/20 rounded-full blur-3xl -mr-20 -mt-20"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-red-900/30 rounded-full blur-3xl -ml-20 -mb-20"></div>

            <img src="https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=256&q=80" alt="Doctor" className="w-36 h-36 rounded-full border-4 border-red-700 shadow-2xl mb-6 object-cover z-10" />
            <h2 className="text-3xl font-extrabold z-10 tracking-tight drop-shadow-md text-white">Dr. Prasanna</h2>
            <p className="text-zinc-400 font-medium text-center mt-2 z-10 text-sm">Specialist in Traditional Bone-Setting & Fracture Healing</p>
          </div>

          {/* RIGHT SIDE: Clean White Form */}
          <div className="w-full md:w-7/12 p-8 md:p-12 bg-white">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-extrabold text-zinc-900 tracking-tight">{isLogin ? 'Patient Portal' : 'Create Account'}</h1>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-zinc-800 mb-1">Phone Number</label>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 0786523985" className="block w-full px-4 py-3.5 bg-zinc-50 border border-zinc-300 rounded-xl focus:ring-2 focus:ring-red-600 outline-none transition-all text-zinc-900 font-bold" required />
              </div>

              {!isLogin && (
                  <div className="animate-fade-in">
                    <label className="block text-sm font-bold text-zinc-800 mb-1">Full Name</label>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" className="block w-full px-4 py-3.5 bg-zinc-50 border border-zinc-300 rounded-xl focus:ring-2 focus:ring-red-600 outline-none transition-all text-zinc-900 font-bold" required />
                  </div>
              )}

              <div>
                <label className="block text-sm font-bold text-zinc-800 mb-1">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="block w-full px-4 py-3.5 bg-zinc-50 border border-zinc-300 rounded-xl focus:ring-2 focus:ring-red-600 outline-none transition-all text-zinc-900 font-bold" required />
              </div>

              {message.text && (
                  <div className={`p-4 rounded-xl text-sm font-bold border animate-fade-in text-center ${message.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                    {message.text}
                  </div>
              )}

              <button type="submit" className="w-full bg-red-700 hover:bg-red-800 text-white font-extrabold text-lg py-4 rounded-xl transition-all shadow-lg mt-4">
                {isLogin ? 'Sign In' : 'Register'}
              </button>
            </form>

            <div className="mt-8 text-center">
              <button onClick={() => { setIsLogin(!isLogin); setMessage({text:'', type:''}); }} className="text-sm text-zinc-500 hover:text-red-700 font-bold">
                {isLogin ? "Don't have an account? Register here" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </div>
      </div>
  );
}