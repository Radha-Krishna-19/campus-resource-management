import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import Header from "../components/Header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BookOpen, Calendar, PlusCircle, AlertTriangle, ArrowRight, MapPin } from "lucide-react";
import { summarizeBookings } from "../lib/bookingSummary";

const CoordinatorDashboard = () => {
  const navigate = useNavigate();
  const [reallocationCount, setReallocationCount] = useState(0);
  const [calendarError, setCalendarError] = useState("");
  const [summary, setSummary] = useState(null);

  // Downloads approved bookings as a .ics file that Google/Outlook/Apple Calendar can import.
  const downloadCalendar = async () => {
    setCalendarError("");
    try {
      const res = await api.get("/bookings/my/calendar.ics", { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "my-bookings.ics";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setCalendarError("Could not download the calendar. Please try again.");
    }
  };

  useEffect(() => {
    // Silently check for pending reallocation requests
    api.get("/reallocation/my")
      .then(res => setReallocationCount(res.data?.length || 0))
      .catch(() => { }); // Non-critical — swallow errors silently
    // Numbers for the at-a-glance tiles; if this fails the tiles simply stay hidden.
    api.get("/bookings/my")
      .then(res => setSummary(summarizeBookings(res.data || [])))
      .catch(() => { });
  }, []);

  const quickLinks = [
    {
      icon: BookOpen,
      title: "Class / Hall Availability",
      description: "Check and request halls for events",
      path: "/hall-availability"
    },
    {
      icon: PlusCircle,
      title: "New Hall Booking Request",
      description: "Create a new booking request for halls",
      path: "/new-booking"
    },
    {
      icon: Calendar,
      title: "My Booking Requests",
      description: "Track approval and allocation status",
      path: "/my-bookings"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 md:px-6 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground-90 mb-2">
            Student Coordinator Dashboard
          </h2>
          <p className="text-muted-foreground">
            Request halls and track booking approvals
          </p>
        </div>

        {/* Reallocation Alert Banner - Styled like Admin Dashboard */}
        {reallocationCount > 0 && (
          <div
            onClick={() => navigate("/reallocation-requests")}
            className="mb-8 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-amber-100 transition-colors group"
          >
            <div className="p-3 bg-amber-100 rounded-xl shadow-sm group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-amber-900 font-semibold text-lg">New Hall Suggestions Available</h3>
              <p className="text-amber-700/90 text-sm mt-1">
                You have {reallocationCount} hall reallocation request(s) waiting for review due to overrides.
              </p>
            </div>
            <Button className="bg-amber-600 hover:bg-amber-700 text-white font-medium px-6 shrink-0 flex items-center gap-2">
              Review Now <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={downloadCalendar} className="flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Add approved bookings to my calendar
          </Button>
          {calendarError && (
            <p role="alert" className="text-sm text-red-600">
              {calendarError}
            </p>
          )}
        </div>

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {quickLinks.map((link, index) => (
            <Card
              key={index}
              onClick={() => navigate(link.path)}
              className={`hover:shadow-xl transition-all cursor-pointer border-l-4 border-l-amrita ${link.color || ""}`}
            >
              <CardHeader className={`flex flex-row items-center gap-4 ${link.textColor || ""}`}>
                <div className={`p-3 rounded-lg ${link.color ? "bg-white/20" : "bg-amrita/10"}`}>
                  <link.icon className={`w-6 h-6 ${link.textColor ? "text-white" : "text-amrita"}`} />
                </div>
                <div className="flex-1">
                  <CardTitle className={`text-lg ${link.textColor || ""}`}>
                    {link.title}
                  </CardTitle>
                  <CardDescription className={link.textColor ? "text-white/80" : ""}>
                    {link.description}
                  </CardDescription>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>

        {/* At a glance: real numbers from your own requests */}
        {summary && (
          <section aria-label="Your requests at a glance" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Pending", value: summary.pending, hint: "waiting for admin" },
              { label: "Approved", value: summary.approved, hint: "hall is yours" },
              { label: "Rejected", value: summary.rejected, hint: "see reason in My Requests" },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => navigate("/my-bookings")}
                className="text-left rounded-xl border bg-card p-5 transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{t.label}</p>
                <p className="mt-2 text-4xl font-bold tabular-nums text-foreground-90">{t.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
              </button>
            ))}
            <div className="rounded-xl border border-amrita/30 bg-amrita/5 p-5">
              <p className="text-xs uppercase tracking-wider text-amrita">Next approved event</p>
              {summary.next ? (
                <>
                  <p className="mt-2 font-semibold text-foreground-90 line-clamp-2">{summary.next.eventTitle}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5" /> {summary.next.hall}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(summary.next.startTime).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Nothing coming up. Approved events show here.</p>
              )}
            </div>
          </section>
        )}

        {/* How it works */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="w-5 h-5 text-amrita" />
              How a request moves
            </CardTitle>
            <CardDescription>
              Check availability first. If an admin overrides your booking, an alternative hall appears under Hall Reallocation Requests.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              {["Fill out the booking request form", "System checks availability automatically", "Admin reviews and approves or rejects", "If overridden, accept an alternative hall"].map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-amrita/10 text-amrita flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                  <span className="text-foreground-90">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default CoordinatorDashboard;
