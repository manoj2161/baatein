import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  LoaderCircle,
  Clock,
  X,
  Check,
  ImagePlus,
  CalendarClock,
  Send,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import {
  getStories,
  getScheduledStories,
  createStory,
} from "../services/storyService";

import StoryViewer from "./StoryViewer";

const STORY_DURATIONS = [1, 3, 5, 9, 12, 24];

export default function StoriesBar() {
  const { user } = useAuth();

  const fileInputRef = useRef(null);

  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const [duration, setDuration] = useState(24);
  const [showDurationModal, setShowDurationModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [scheduledAt, setScheduledAt] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // LOAD PUBLISHED AND SCHEDULED STORIES
  const loadStories = async () => {
    try {
      setLoading(true);
      setError("");

      const [publishedStories, scheduledStories] = await Promise.all([
        getStories(),
        getScheduledStories(),
      ]);

      // Attach the current user's information to scheduled stories.
      const ownerScheduledStories = scheduledStories.map((story) => ({
        ...story,
        user: {
          _id: user?._id,
          username: user?.username,
          profilePicture: user?.profilePicture,
        },
        isScheduled: true,
        isViewed: true,
      }));

      // Scheduled stories are merged only into this owner's local state.
      setStories([...publishedStories, ...ownerScheduledStories]);
    } catch (err) {
      console.error("Load stories error:", err);
      setError("Unable to load stories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      loadStories();
    }
  }, [user?._id]);

  // UPDATE VIEWED STATUS
  const handleViewed = useCallback((storyId) => {
    setStories((currentStories) =>
      currentStories.map((story) =>
        story._id === storyId ? { ...story, isViewed: true } : story,
      ),
    );
  }, []);

  // OPEN DURATION SELECTION
  const handleAddStory = () => {
    setError("");
    setNotice("");
    setShowDurationModal(true);
  };

  // OPEN FILE PICKER
  const handleChooseMedia = () => {
    setShowDurationModal(false);
    fileInputRef.current?.click();
  };

  // VALIDATE SELECTED MEDIA
  const handleUpload = (event) => {
    const input = event.target;
    const file = input.files?.[0];

    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setError("Please select a valid image or video.");
      input.value = "";
      return;
    }

    setError("");
    setNotice("");
    setSelectedFile(file);
    setScheduledAt("");
    setShowPublishModal(true);

    input.value = "";
  };

  // PUBLISH OR SCHEDULE STORY
  const handlePublish = async (mode) => {
    if (!selectedFile) {
      setError("Please select an image or video.");
      return;
    }

    if (mode === "schedule") {
      if (!scheduledAt) {
        setError("Please select a date and time.");
        return;
      }

      const selectedDate = new Date(scheduledAt);

      if (Number.isNaN(selectedDate.getTime())) {
        setError("Please select a valid date and time.");
        return;
      }

      if (selectedDate.getTime() <= Date.now()) {
        setError("Scheduled time must be in the future.");
        return;
      }
    }

    try {
      setUploading(true);
      setError("");
      setNotice("");

      const formData = new FormData();

      formData.append("media", selectedFile);
      formData.append("duration", String(duration));

      if (mode === "schedule") {
        formData.append("scheduledAt", new Date(scheduledAt).toISOString());
      }

      await createStory(formData);

      setShowPublishModal(false);
      setSelectedFile(null);
      setScheduledAt("");

      if (mode === "schedule") {
        setNotice("Your story has been scheduled successfully.");
      } else {
        setNotice("Your story has been published successfully.");
      }

      // Reload both published and scheduled stories.
      await loadStories();
    } catch (err) {
      console.error("Story upload error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to process your story. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  };

  // CLOSE PUBLISH MODAL
  const handleClosePublishModal = () => {
    if (uploading) return;

    setShowPublishModal(false);
    setSelectedFile(null);
    setScheduledAt("");
  };

  // REMOVE DELETED STORY
  const handleDelete = (storyId) => {
    setStories((currentStories) =>
      currentStories.filter((story) => story._id !== storyId),
    );

    setSelectedIndex(null);
  };

  // GET LATEST STORY FOR EACH USER.
  // Prioritize the owner's scheduled story in their own story slot.
  const latestStories = Object.values(
    stories.reduce((groups, story) => {
      const userId = story.user?._id;

      if (!userId) return groups;

      const existing = groups[userId];

      if (!existing) {
        groups[userId] = story;
        return groups;
      }

      if (story.isScheduled && !existing.isScheduled) {
        groups[userId] = story;
        return groups;
      }

      if (
        story.isScheduled === existing.isScheduled &&
        new Date(story.createdAt) > new Date(existing.createdAt)
      ) {
        groups[userId] = story;
      }

      return groups;
    }, {}),
  );

  // SEPARATE YOUR STORY FROM OTHER USERS' STORIES
  const myStory = latestStories.find(
    (story) => String(story.user?._id) === String(user?._id),
  );

  const otherStories = latestStories.filter(
    (story) => String(story.user?._id) !== String(user?._id),
  );

  // OPEN STORY VIEWER
  const openStory = (story) => {
    const index = stories.findIndex((item) => item._id === story._id);

    if (index !== -1) {
      setSelectedIndex(index);
    }
  };

  const handleMyProfileClick = () => {
    if (myStory) {
      openStory(myStory);
    }
  };

  // MINIMUM SELECTABLE DATE/TIME
  const getMinimumDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 1);

    const offset = now.getTimezoneOffset() * 60000;

    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  };

  return (
    <>
      <section className="mb-4 rounded-xl border border-gray-200 bg-surface p-3 shadow-sm sm:mb-6 sm:p-5">
        {/* STORIES HEADING */}
        <div className="mb-5">
          <h3 className="text-base font-semibold text-gray-900">Stories</h3>

          <p className="mt-1 text-xs text-gray-500">See what's happening</p>
        </div>

        {/* STORY LIST */}
        <div className="flex gap-4 overflow-x-auto overscroll-x-contain pb-2 scrollbar-hide sm:gap-5">
          {/* YOUR STORY */}
          <div className="flex w-[68px] min-w-[68px] shrink-0 flex-col items-center gap-2">
            <div
              className={`relative h-[62px] w-[62px] rounded-full p-[2px] ${
                myStory
                  ? myStory.isScheduled
                    ? "bg-primary"
                    : myStory.isViewed
                      ? "bg-gray-300"
                      : "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600"
                  : "bg-gray-200"
              }`}
            >
              <button
                type="button"
                onClick={handleMyProfileClick}
                disabled={!myStory}
                aria-label={
                  myStory
                    ? myStory.isScheduled
                      ? "Preview your scheduled story"
                      : "View your story"
                    : "Your profile picture"
                }
                className="h-full w-full rounded-full bg-surface p-[3px]"
              >
                <img
                  src={
                    user?.profilePicture ||
                    "https://placehold.co/150x150?text=You"
                  }
                  alt="Your profile"
                  className="h-full w-full rounded-full object-cover"
                />
              </button>

              {/* ADD STORY BUTTON */}
              <button
                type="button"
                onClick={handleAddStory}
                disabled={uploading}
                aria-label="Add a story"
                title="Add story"
                className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary shadow-sm transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <Plus size={15} />
                )}
              </button>
            </div>

            <span className="max-w-[70px] truncate text-xs text-gray-600">
              {uploading ? "Uploading..." : "Your story"}
            </span>

            {myStory?.isScheduled && (
              <span className="text-[10px] font-medium text-primary">
                Scheduled
              </span>
            )}
          </div>

          {/* OTHER USERS' STORIES */}
          {otherStories.map((story) => {
            const isViewed = Boolean(story.isViewed);

            return (
              <button
                key={story._id}
                type="button"
                onClick={() => openStory(story)}
                aria-label={`View ${story.user?.username || "user"}'s story`}
                className="flex w-[68px] min-w-[68px] shrink-0 flex-col items-center gap-2"
              >
                <div
                  className={`h-[62px] w-[62px] rounded-full p-[2px] ${
                    isViewed
                      ? "bg-gray-300"
                      : "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600"
                  }`}
                >
                  <div className="h-full w-full rounded-full bg-surface p-[3px]">
                    <img
                      src={
                        story.user?.profilePicture ||
                        "https://placehold.co/150x150?text=U"
                      }
                      alt={story.user?.username || "User"}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                </div>

                <span className="max-w-[70px] truncate text-xs text-gray-600">
                  {story.user?.username || "User"}
                </span>
              </button>
            );
          })}
        </div>

        {loading && (
          <p className="mt-3 text-center text-xs text-gray-400">
            Loading stories...
          </p>
        )}

        {error && (
          <p className="mt-3 text-center text-xs text-red-500">{error}</p>
        )}

        {notice && (
          <p className="mt-3 text-center text-xs text-green-600">{notice}</p>
        )}

        {!loading && stories.length === 0 && (
          <p className="mt-3 text-center text-xs text-gray-400">
            No stories yet. Share your first story.
          </p>
        )}
      </section>

      {/* HIDDEN MEDIA INPUT */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleUpload}
        disabled={uploading}
        className="hidden"
      />

      {/* STORY DURATION MODAL */}
      {showDurationModal && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowDurationModal(false);
            }
          }}
        >
          <div className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-gray-100 bg-surface shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Clock size={21} />
                </div>

                <h3 className="text-lg font-semibold text-gray-900">
                  Story duration
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Choose when your story should disappear.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDurationModal(false)}
                aria-label="Close duration selection"
                className="rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5">
              <div className="grid grid-cols-3 gap-2">
                {STORY_DURATIONS.map((hours) => {
                  const selected = duration === hours;

                  return (
                    <button
                      key={hours}
                      type="button"
                      onClick={() => setDuration(hours)}
                      className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-4 transition ${
                        selected
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-gray-200 bg-surface text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-2 top-2">
                          <Check size={14} />
                        </span>
                      )}

                      <span className="text-xl font-semibold">{hours}</span>

                      <span className="mt-1 text-xs">
                        {hours === 1 ? "Hour" : "Hours"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-3">
                <Clock size={16} className="shrink-0 text-primary" />

                <p className="text-xs text-gray-600">
                  Your story will be visible for{" "}
                  <span className="font-semibold text-gray-900">
                    {duration} {duration === 1 ? "hour" : "hours"}
                  </span>
                  .
                </p>
              </div>

              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDurationModal(false)}
                  className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleChooseMedia}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90"
                >
                  <ImagePlus size={17} />
                  Choose media
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PUBLISH OR SCHEDULE MODAL */}
      {showPublishModal && (
        <div
          className="fixed inset-0 z-[160] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleClosePublishModal();
            }
          }}
        >
          <div className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-gray-100 bg-surface shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarClock size={21} />
                </div>

                <h3 className="text-lg font-semibold text-gray-900">
                  Share your story
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Choose when you want your story to go live.
                </p>
              </div>

              <button
                type="button"
                onClick={handleClosePublishModal}
                disabled={uploading}
                aria-label="Close publishing options"
                className="rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5">
              {/* SELECTED MEDIA */}
              {selectedFile && (
                <div className="mb-5 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ImagePlus size={20} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-800">
                      {selectedFile.name}
                    </p>

                    <p className="text-xs text-gray-500">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      {" · "}
                      {selectedFile.type.startsWith("video/")
                        ? "Video"
                        : "Image"}
                    </p>
                  </div>
                </div>
              )}

              {/* DURATION SUMMARY */}
              <div className="mb-5 flex items-center justify-between rounded-lg bg-gray-50 px-3 py-3">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-primary" />

                  <span className="text-sm text-gray-600">Story duration</span>
                </div>

                <span className="text-sm font-semibold text-gray-900">
                  {duration} {duration === 1 ? "hour" : "hours"}
                </span>
              </div>

              {/* SCHEDULE DATE AND TIME */}
              <div className="mb-5">
                <label
                  htmlFor="story-scheduled-at"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Schedule date and time
                </label>

                <input
                  id="story-scheduled-at"
                  type="datetime-local"
                  min={getMinimumDateTime()}
                  value={scheduledAt}
                  onChange={(event) => {
                    setScheduledAt(event.target.value);
                    setError("");
                  }}
                  disabled={uploading}
                  className="w-full rounded-xl border border-gray-200 bg-surface px-3 py-3 text-sm text-gray-700 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:opacity-50"
                />

                <p className="mt-2 text-xs text-gray-500">
                  Your story will be published automatically at the selected
                  time.
                </p>
              </div>

              {error && (
                <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </p>
              )}

              {/* PUBLISHING ACTIONS */}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => handlePublish("now")}
                  disabled={uploading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploading ? (
                    <>
                      <LoaderCircle size={17} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Send size={17} />
                      Post Now
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handlePublish("schedule")}
                  disabled={uploading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary/5 px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploading ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <CalendarClock size={17} />
                  )}
                  Schedule Story
                </button>

                <button
                  type="button"
                  onClick={handleClosePublishModal}
                  disabled={uploading}
                  className="w-full rounded-xl px-4 py-2 text-sm font-medium text-gray-500 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STORY VIEWER */}
      {selectedIndex !== null && (
        <StoryViewer
          stories={stories}
          initialIndex={selectedIndex}
          onClose={() => setSelectedIndex(null)}
          onDelete={handleDelete}
          onViewed={handleViewed}
        />
      )}
    </>
  );
}
