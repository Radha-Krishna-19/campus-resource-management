import React, { useEffect, useState } from "react";
import api from "../services/api";
import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ArrowLeft, Calendar, Clock, MapPin, FileText, XCircle, AlertTriangle, Search, Filter, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Badge } from "../components/ui/badge";
import { Skeleton } from "../components/ui/skeleton";
import EmptyState from "../components/EmptyState";

const MyBookings = () => {
  const navigate = useNavigate();
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  // Filter states
  const [filters, setFilters] = useState({
    status: "all",
    date: "",
    search: "",
    dept: "all"
  });

  const fetchMyBookings = async () => {
    try {
      setLoading(true);
      const res = await api.get("/bookings/my", { params: filters });
      setMyBookings(res.data || []);
    } catch (error) {
      console.error("Failed to load bookings", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyBookings();
  }, [filters]);

  const handleCancel = async (bookingId) => {
    try {
      setCancellingId(bookingId);
      await api.patch(`/bookings/${bookingId}/cancel`);
      toast.success("Booking cancelled successfully.");
      setConfirmCancelId(null);
      fetchMyBookings();
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to cancel booking.";
      toast.error(msg);
    } finally {
      setCancellingId(null);
    }
  };

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric"
    });

  const formatTime = (dateString) =>
    new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit"
    });

  // One compact row per request: coordinators scan many requests, so the date, time,
  // hall and status line up in columns instead of one large card per booking.
  const BookingCard = ({ booking }) => {
    const canCancel = booking.status === "pending" || booking.status === "approved";
    const isConfirming = confirmCancelId === booking._id;
    const isCancelling = cancellingId === booking._id;
    const overridden = booking.rejectionReason && booking.rejectionReason.includes("overridden");

    return (
      <li className="px-4 py-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_auto_auto] md:items-center md:gap-4">
          <div className="min-w-0">
            <p className="font-medium text-foreground-90 truncate" title={booking.eventDescription || booking.eventTitle}>{booking.eventTitle}</p>
            <p className="text-sm text-muted-foreground truncate">
              {booking.facultyName}{booking.facultyDepartment ? `, ${booking.facultyDepartment}` : ""}
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-sm"><MapPin className="w-4 h-4 text-muted-foreground shrink-0" />{booking.hall}</p>
          <p className="flex items-center gap-1.5 text-sm tabular-nums">
            <Clock className="w-4 h-4 text-muted-foreground shrink-0" />
            {formatDate(booking.startTime)}, {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
          </p>
          <Badge variant={booking.status} className="justify-self-start md:justify-self-auto">{booking.status}</Badge>
          <div className="md:w-28 md:text-right">
            {canCancel && !isConfirming && (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => setConfirmCancelId(booking._id)}
              >
                <XCircle className="w-4 h-4 mr-1" /> Cancel
              </Button>
            )}
          </div>
        </div>

        {isConfirming && (
          <div className="mt-3 flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950 dark:border-amber-900">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-100 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" /> Cancel this booking? The hall is released for others.
            </p>
            <div className="flex gap-2">
              <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={() => handleCancel(booking._id)} disabled={isCancelling}>
                {isCancelling ? "Cancelling..." : "Yes, cancel"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirmCancelId(null)}>Keep booking</Button>
            </div>
          </div>
        )}

        {booking.rejectionReason && (
          <div className={`mt-3 flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between ${overridden ? "bg-orange-50 border-orange-200" : "bg-red-50 border-red-200"}`}>
            <p className={`text-sm ${overridden ? "text-orange-800" : "text-red-800"}`}>
              <span className="font-medium">{overridden ? "Overridden by admin: " : "Reason: "}</span>{booking.rejectionReason}
            </p>
            {overridden && (
              <Button size="sm" variant="outline" className="shrink-0 border-orange-300 text-orange-700 hover:bg-orange-100" onClick={() => navigate("/reallocation-requests")}>
                <Sparkles className="w-4 h-4 mr-1" /> Find alternative halls
              </Button>
            )}
          </div>
        )}
      </li>
    );
  };

  const groupedBookings = {
    pending: myBookings.filter((b) => b.status === "pending"),
    approved: myBookings.filter((b) => b.status === "approved"),
    rejected: myBookings.filter((b) => b.status === "rejected"),
    cancelled: myBookings.filter((b) => b.status === "cancelled")
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-6 py-8">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/coordinator-dashboard")}
            className="mb-4 bg-amrita text-white flex items-center gap-1 hover:bg-amrita/95"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h2 className="text-3xl font-bold text-foreground-90 mb-2">My Booking Requests</h2>
          <p className="text-muted-foreground">Track all your booking requests and their approval status</p>
        </div>

        {/* Filters Section */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 p-4 bg-muted/30 rounded-xl border">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search title, hall, faculty..."
              className="pl-9"
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
            />
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
            <Input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
            />
          </div>

          <Select
            value={filters.status}
            onValueChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
          >
            <SelectTrigger>
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <SelectValue placeholder="All Statuses" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.dept}
            onValueChange={(val) => setFilters(prev => ({ ...prev, dept: val }))}
          >
            <SelectTrigger>
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-muted-foreground" />
                <SelectValue placeholder="All Departments" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              <SelectItem value="Computer Science">Computer Science</SelectItem>
              <SelectItem value="Electronics">Electronics</SelectItem>
              <SelectItem value="Mechanical">Mechanical</SelectItem>
              <SelectItem value="Civil">Civil</SelectItem>
              <SelectItem value="Mathematics">Mathematics</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : myBookings.length === 0 ? (
          <Card>
            <CardContent className="py-4">
              <EmptyState
                icon={Calendar}
                title="No booking requests yet"
                description="Once you submit a booking request, it'll show up here."
              />
              <div className="flex justify-center">
                <Button onClick={() => navigate("/new-booking")} className="mt-2 bg-amrita text-white">
                  Create New Booking Request
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {groupedBookings.pending.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-3 text-yellow-800">Pending ({groupedBookings.pending.length})</h3>
                <ul className="rounded-xl border bg-card divide-y">
                  {groupedBookings.pending.map((b) => <BookingCard key={b._id} booking={b} />)}
                </ul>
              </div>
            )}
            {groupedBookings.approved.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-3 text-green-800">Approved ({groupedBookings.approved.length})</h3>
                <ul className="rounded-xl border bg-card divide-y">
                  {groupedBookings.approved.map((b) => <BookingCard key={b._id} booking={b} />)}
                </ul>
              </div>
            )}
            {groupedBookings.rejected.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-3 text-red-800">Rejected ({groupedBookings.rejected.length})</h3>
                <ul className="rounded-xl border bg-card divide-y">
                  {groupedBookings.rejected.map((b) => <BookingCard key={b._id} booking={b} />)}
                </ul>
              </div>
            )}
            {groupedBookings.cancelled.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-3 text-gray-600">Cancelled ({groupedBookings.cancelled.length})</h3>
                <ul className="rounded-xl border bg-card divide-y">
                  {groupedBookings.cancelled.map((b) => <BookingCard key={b._id} booking={b} />)}
                </ul>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default MyBookings;
