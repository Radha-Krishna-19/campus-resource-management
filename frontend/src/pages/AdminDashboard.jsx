import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import api from "../services/api";
import Header from '../components/Header';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { Button } from '../components/ui/button';
import { Users, BarChart3, Shield, CalendarCheck, AlertTriangle, Check, X, MapPin, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } }
};
const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 }
};

const AdminDashboard = () => {
  // ---------------- STATES ----------------
  const [pendingBookings, setPendingBookings] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [rejecting, setRejecting] = useState(null);   // booking id whose reject box is open
  const [reason, setReason] = useState('');
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalAdmins: 0,
    pendingAdmins: 0,
    pendingBookings: 0,
    totalHalls: 0
  });
  const { user } = useAuth();

  const navigate = useNavigate();

  // ---------------- STATIC DATA ----------------
  const quickLinks = [
    {
      icon: Users,
      title: 'User Management',
      description: 'Manage all users',
      onClick: () => navigate('/admin/user-management')
    },
    {
      icon: CalendarCheck,
      title: 'Hall Booking Approvals',
      description: 'Review booking requests',
      onClick: () => navigate('/admin/hall-booking-approvals')
    },
    {
      icon: BarChart3,
      title: 'Reports',
      description: 'View analytics & reports',
      onClick: () => navigate('/admin/reports')
    },
    {
      icon: Shield,
      title: 'Audit Logs',
      description: 'View system history',
      onClick: () => navigate('/admin/audit-logs')
    },
  ];

  // ---------------- API CALLS ----------------

  const fetchStats = async () => {
    try {
      const res = await api.get('/auth/stats');
      setStats(res.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchPendingBookings = async () => {
    try {
      const res = await api.get('/bookings/pending');
      setPendingBookings(res.data || []);
    } catch (error) {
      console.error('Error fetching pending bookings:', error);
    }
  };

  // Approve / reject straight from the dashboard: approving is the admin's main job.
  const decide = async (id, action) => {
    setBusyId(id);
    try {
      const res = action === 'approve'
        ? await api.patch(`/bookings/${id}/approve`)
        : await api.patch(`/bookings/${id}/reject`, { reason });
      toast.success(res.data?.message || (action === 'approve' ? 'Booking approved' : 'Booking rejected'));
      setPendingBookings((list) => list.filter((b) => b._id !== id));
      setStats((s) => ({ ...s, pendingBookings: Math.max(0, (s.pendingBookings || 1) - 1) }));
      setRejecting(null);
      setReason('');
    } catch (error) {
      toast.error(error.response?.data?.message || `Could not ${action} this booking`);
    } finally {
      setBusyId(null);
    }
  };

  const when = (b) => {
    const s = new Date(b.startTime), e = new Date(b.endTime);
    const day = s.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const t = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return `${day}, ${t(s)} – ${t(e)}`;
  };

  // ---------------- EFFECT ----------------
  useEffect(() => {
    fetchPendingBookings();
    fetchStats();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-6 py-8">
        {/* TITLE */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground-90 mb-2">Admin Dashboard</h2>
          <p className="text-muted-foreground">Welcome to the administration portal</p>
        </div>

        {/* Override Notifications Alert */}
        {pendingBookings.some(b => b.isConflict) && (
          <div
            onClick={() => navigate('/admin/hall-booking-approvals')}
            className="mb-8 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-amber-100 transition-colors group"
          >
            <div className="p-3 bg-amber-100 rounded-xl shadow-sm group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-amber-900 font-semibold text-lg">Override Requests Pending</h3>
              <p className="text-amber-700/90 text-sm mt-1">
                {(() => { const n = pendingBookings.filter(b => b.isConflict).length; return `${n} ${n === 1 ? 'request wants' : 'requests want'} to override an existing booking and need${n === 1 ? 's' : ''} your review.`; })()}
              </p>
            </div>
            <Button className="bg-amber-600 hover:bg-amber-700 text-white font-medium px-6">
              Review Now
            </Button>
          </div>
        )}

        {/* Stats Grid */}
        {/* Stats Grid */}
        {statsLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Coordinators', value: stats.totalStudents },
              { label: 'Admins', value: stats.totalAdmins },
              { label: 'Pending bookings', value: stats.pendingBookings, accent: stats.pendingBookings > 0 },
              { label: 'Rooms', value: stats.totalHalls, to: '/admin/room-management' },
            ].map((t) => (
              <div
                key={t.label}
                onClick={t.to ? () => navigate(t.to) : undefined}
                className={`rounded-xl border bg-card p-5 ${t.to ? 'cursor-pointer transition-colors hover:bg-secondary' : ''} ${t.accent ? 'border-amrita/40' : ''}`}
              >
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{t.label}</p>
                <p className={`mt-2 text-4xl font-bold tabular-nums ${t.accent ? 'text-amrita' : 'text-foreground-90'}`}>{t.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Waiting for approval: decide here without opening another page */}
        <section aria-labelledby="pending-title" className="mb-8 rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
            <div>
              <h3 id="pending-title" className="font-semibold text-foreground-90">Waiting for your approval</h3>
              <p className="text-sm text-muted-foreground">Newest first. Bookings that override another event open on the approvals page.</p>
            </div>
            <Button variant="outline" onClick={() => navigate('/admin/hall-booking-approvals')} className="shrink-0">
              Open approvals page <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
          {pendingBookings.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing waiting. New requests appear here.</p>
          ) : (
            <ul className="divide-y">
              {pendingBookings.slice(0, 6).map((b) => (
                <li key={b._id} className="px-5 py-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground-90 truncate">
                        {b.eventTitle}
                        {b.isConflict && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-100">Overrides a booking</span>}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{b.hall}</span>
                        <span>{when(b)}</span>
                        {b.coordinator?.username && <span>by {b.coordinator.username}</span>}
                        {b.facultyName && <span>for {b.facultyName}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {b.isConflict ? (
                        <Button variant="outline" onClick={() => navigate('/admin/hall-booking-approvals')}>Review</Button>
                      ) : (
                        <>
                          <Button
                            onClick={() => decide(b._id, 'approve')}
                            disabled={busyId === b._id}
                            className="bg-amrita text-white hover:bg-amrita/90"
                            aria-label={`Approve ${b.eventTitle}`}
                          >
                            <Check className="w-4 h-4 mr-1" /> Approve
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => { setRejecting(rejecting === b._id ? null : b._id); setReason(''); }}
                            disabled={busyId === b._id}
                            aria-label={`Reject ${b.eventTitle}`}
                          >
                            <X className="w-4 h-4 mr-1" /> Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {rejecting === b._id && (
                    <form
                      className="mt-3 flex flex-col gap-2 sm:flex-row"
                      onSubmit={(e) => { e.preventDefault(); decide(b._id, 'reject'); }}
                    >
                      <label className="sr-only" htmlFor={`reason-${b._id}`}>Reason for rejecting</label>
                      <input
                        id={`reason-${b._id}`}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Reason (shown to the coordinator)"
                        className="h-10 flex-1 rounded-md border bg-background px-3 text-sm"
                        autoFocus
                      />
                      <Button type="submit" variant="destructive" disabled={busyId === b._id}>Confirm reject</Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick Links */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
        >
          {quickLinks.map((link, index) => (
            <motion.div key={index} variants={cardVariants}>
              <Card
                className="cursor-pointer hover:shadow-lg transition-shadow hover:border-amrita"
                onClick={link.onClick}
              >
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="p-3 bg-amrita/10 rounded-lg">
                    <link.icon className="w-6 h-6 text-amrita" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{link.title}</CardTitle>
                    <CardDescription>{link.description}</CardDescription>
                  </div>
                </CardHeader>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </main>
    </div>
  );
};

export default AdminDashboard;