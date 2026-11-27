import { useEffect, useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  LoaderCircle,
  Clock,
  CalendarClock,
} from "lucide-react";

import {
  deleteStory,
  viewStory,
  getStoryViewers,
} from "../services/storyService";

import { useAuth } from "../context/AuthContext";

export default function StoryViewer({
  stories,
  initialIndex,
  onClose,
  onDelete,
  onViewed,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [deleting, setDeleting] = useState(false);
  const [showViewers, setShowViewers] = useState(false);
  const [viewers, setViewers] = useState([]);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const [viewerError, setViewerError] = useState("");
  const [currentTime, setCurrentTime] = useState(Date.now());

  const { user } = useAuth();

  const story = stories[index];

  const owner = story?.user || {};
  const isOwner = String(owner._id) === String(user?._id);
  const isScheduled = Boolean(
    story?.isScheduled || story?.status === "scheduled",
  );

  // UPDATE CLOCK EVERY MINUTE
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // FORMAT POSTED TIME
  const formatPostedTime = (date) => {
    if (!date) return "Recently";

    const timestamp = new Date(date).getTime();

    if (Number.isNaN(timestamp)) return "Recently";

    const seconds = Math.max(0, Math.floor((currentTime - timestamp) / 1000));

    if (seconds < 60) return "Just now";

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
      return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    }

    const days = Math.floor(hours / 24);

    if (days === 1) return "Yesterday";

    if (days < 7) return `${days} days ago`;

    const weeks = Math.floor(days / 7);

    if (weeks < 5) {
      return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
    }

    const months = Math.floor(days / 30);

    if (months < 12) {
      return `${months} ${months === 1 ? "month" : "months"} ago`;
    }

    const years = Math.floor(days / 365);

    return `${years} ${years === 1 ? "year" : "years"} ago`;
  };

  // FORMAT SCHEDULED PUBLICATION DATE
  const formatScheduledDate = (date) => {
    if (!date) return "Publication time unavailable";

    const timestamp = new Date(date).getTime();

    if (Number.isNaN(timestamp)) {
      return "Publication time unavailable";
    }

    return new Date(timestamp).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // CALCULATE REMAINING STORY DURATION
  const formatRemainingTime = (expiresAt) => {
    if (!expiresAt) return "Expiry unavailable";

    const expiryTimestamp = new Date(expiresAt).getTime();

    if (Number.isNaN(expiryTimestamp)) {
      return "Expiry unavailable";
    }

    const remaining = expiryTimestamp - currentTime;

    if (remaining <= 0) return "Expired";

    const hours = Math.floor(remaining / (1000 * 60 * 60));

    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `Expires in ${hours}h ${minutes}m`;
    }

    return `Expires in ${minutes}m`;
  };

  // RECORD VIEWS ONLY FOR PUBLISHED STORIES
  useEffect(() => {
    if (!story || isOwner || isScheduled) return;

    let cancelled = false;

    const recordView = async () => {
      try {
        await viewStory(story._id);

        if (!cancelled) {
          onViewed?.(story._id);
        }
      } catch (error) {
        console.error("Unable to record story view:", error);
      }
    };

    recordView();

    return () => {
      cancelled = true;
    };
  }, [story?._id, isOwner, isScheduled, onViewed]);

  // RESET VIEWER HISTORY WHEN STORY CHANGES
  useEffect(() => {
    setShowViewers(false);
    setViewers([]);
    setViewerError("");
  }, [story?._id]);

  // AUTOMATICALLY MOVE TO NEXT STORY AFTER 7 SECONDS
  useEffect(() => {
    if (!story || showViewers) return;

    const timer = setTimeout(() => {
      if (index < stories.length - 1) {
        setIndex((current) => current + 1);
      } else {
        onClose();
      }
    }, 7000);

    return () => clearTimeout(timer);
  }, [index, story?._id, stories.length, onClose, showViewers]);

  if (!story) return null;

  // FORMAT VIEWER'S VIEWING TIME
  const formatViewedTime = (date) => {
    if (!date) return "Recently";

    const timestamp = new Date(date).getTime();

    if (Number.isNaN(timestamp)) return "Recently";

    const seconds = Math.floor((currentTime - timestamp) / 1000);

    if (seconds < 0) return "Recently";
    if (seconds < 60) return "Just now";

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
      return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    }

    const days = Math.floor(hours / 24);

    return `${days} ${days === 1 ? "day" : "days"} ago`;
  };

  // DELETE STORY
  const handleDelete = async () => {
    if (!window.confirm("Delete this story?")) return;

    try {
      setDeleting(true);

      await deleteStory(story._id);

      onDelete(story._id);
    } catch (error) {
      console.error("Unable to delete story:", error);
      setDeleting(false);
    }
  };

  // GET STORY VIEWERS
  const handleGetViewers = async () => {
    // Scheduled previews must never show viewer history.
    if (isScheduled) return;

    if (showViewers) {
      setShowViewers(false);
      return;
    }

    setShowViewers(true);
    setLoadingViewers(true);
    setViewerError("");

    try {
      const data = await getStoryViewers(story._id);
      setViewers(data.viewers || []);
    } catch (error) {
      console.error("Unable to load story viewers:", error);

      setViewerError(
        error.response?.data?.message ||
          "Unable to load viewers. Please try again.",
      );
    } finally {
      setLoadingViewers(false);
    }
  };

  // PREVIOUS STORY
  const previous = () => {
    if (index > 0) {
      setIndex((current) => current - 1);
    }
  };

  // NEXT STORY
  const next = () => {
    if (index < stories.length - 1) {
      setIndex((current) => current + 1);
    } else {
      onClose();
    }
  };

  const viewerCount = story.viewersCount || 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black sm:bg-black/95 sm:p-4">
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-black sm:h-[85vh] sm:rounded-xl">
        {/* CLOSE BUTTON */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close story"
          className="absolute right-3 top-4 z-[120] rounded-full bg-black/60 p-2.5 text-white transition hover:bg-white/20 sm:right-4 sm:top-4"
        >
          <X size={23} />
        </button>

        {/* PROGRESS BARS */}
        <div className="absolute left-3 right-14 top-3 z-20 flex gap-1">
          {stories.map((item, i) => (
            <div
              key={item._id}
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
            >
              <div
                className={`h-full rounded-full bg-white ${
                  i <= index ? "w-full" : "w-0"
                }`}
              />
            </div>
          ))}
        </div>

        {/* USER INFORMATION */}
        <div className="absolute left-3 right-14 top-7 z-20 flex items-center gap-2 sm:left-4">
          <img
            src={owner.profilePicture || "https://placehold.co/40x40?text=U"}
            alt={owner.username || "User"}
            className="h-9 w-9 shrink-0 rounded-full border border-white/40 object-cover"
          />

          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-white">
              {owner.username || "User"}
            </span>

            {isScheduled ? (
              <>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-blue-300">
                  <CalendarClock size={12} />
                  Scheduled preview
                </span>

                <span className="mt-0.5 text-[11px] text-white/80">
                  Publishes: {formatScheduledDate(story.scheduledAt)}
                </span>
              </>
            ) : (
              <span className="text-[11px] text-white/70">
                {formatPostedTime(story.createdAt)}
              </span>
            )}

            {/* EXPIRY INFORMATION FOR PUBLISHED OWNER STORIES */}
            {isOwner && !isScheduled && (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-white/80">
                <Clock size={11} />
                {formatRemainingTime(story.expiresAt)}
              </span>
            )}
          </div>
        </div>

        {/* STORY MEDIA */}
        <div className="flex h-full w-full items-center justify-center">
          {story.mediaType === "video" ? (
            <video
              key={story._id}
              src={story.mediaUrl}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-contain"
            />
          ) : (
            <img
              key={story._id}
              src={story.mediaUrl}
              alt="Story"
              className="h-full w-full object-contain"
            />
          )}
        </div>

        {/* PREVIOUS STORY */}
        <button
          type="button"
          onClick={previous}
          disabled={index === 0 || showViewers}
          aria-label="Previous story"
          className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/70 disabled:opacity-20"
        >
          <ChevronLeft size={25} />
        </button>

        {/* NEXT STORY */}
        <button
          type="button"
          onClick={next}
          disabled={showViewers}
          aria-label="Next story"
          className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/70 disabled:opacity-20"
        >
          <ChevronRight size={25} />
        </button>

        {/* OWNER ACTIONS */}
        {isOwner && !showViewers && (
          <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-white/10 bg-black/70 px-5 py-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
            {isScheduled ? (
              <div className="flex items-center gap-2 text-sm text-blue-300">
                <CalendarClock size={18} />
                <span>Scheduled story preview</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGetViewers}
                className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
              >
                <Eye size={19} />
                <span>{viewerCount} views</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              aria-label="Delete story"
              className="flex items-center gap-2 rounded-full bg-red-500/15 px-4 py-2.5 text-sm font-medium text-red-400 transition hover:bg-red-500/30 disabled:opacity-50"
            >
              {deleting ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <Trash2 size={18} />
              )}
            </button>
          </div>
        )}

        {/* STORY VIEWER HISTORY - PUBLISHED STORIES ONLY */}
        {showViewers && isOwner && !isScheduled && (
          <div className="absolute inset-x-0 bottom-0 z-40 max-h-[65%] overflow-hidden rounded-t-2xl bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
              <div>
                <h3 className="font-semibold text-gray-900">Story viewers</h3>

                <p className="mt-1 text-xs text-gray-500">
                  {viewers.length} {viewers.length === 1 ? "person" : "people"}{" "}
                  viewed your story
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowViewers(false)}
                aria-label="Close viewer history"
                className="rounded-full bg-gray-100 p-2 text-gray-600 hover:bg-gray-200"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[calc(65vh-85px)] overflow-y-auto px-4 pb-6">
              {loadingViewers && (
                <div className="flex justify-center py-8">
                  <LoaderCircle
                    size={25}
                    className="animate-spin text-primary"
                  />
                </div>
              )}

              {viewerError && (
                <p className="py-6 text-center text-sm text-red-500">
                  {viewerError}
                </p>
              )}

              {!loadingViewers && !viewerError && viewers.length === 0 && (
                <div className="py-8 text-center">
                  <Eye size={28} className="mx-auto mb-2 text-gray-300" />

                  <p className="text-sm text-gray-500">
                    No one has viewed this story yet.
                  </p>
                </div>
              )}

              {!loadingViewers &&
                viewers.map((viewer) => (
                  <div
                    key={viewer._id}
                    className="flex items-center justify-between gap-3 border-b border-gray-100 py-3 last:border-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={
                          viewer.profilePicture ||
                          "https://placehold.co/40x40?text=U"
                        }
                        alt={viewer.username || "User"}
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />

                      <span className="truncate text-sm font-medium text-gray-800">
                        {viewer.username || "User"}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 text-xs text-gray-400">
                      <Clock size={13} />
                      <span>{formatViewedTime(viewer.viewedAt)}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
