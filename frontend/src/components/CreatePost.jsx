import { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Video,
  UploadCloud,
  X,
  LoaderCircle,
  Send,
  Sparkles,
  Image as ImageIcon,
  Film,
  CheckCircle2,
} from "lucide-react";

import { createPost } from "../services/postService";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

const CreatePost = ({ onPostCreated }) => {
  const [caption, setCaption] = useState("");
  const [media, setMedia] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef(null);

  const isVideo = media?.type.startsWith("video/");

  useEffect(() => {
    if (!media) {
      setPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(media);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [media]);

  const validateFile = (file) => {
    if (!file) return false;

    const isImage = file.type.startsWith("image/");
    const isVideoFile = file.type.startsWith("video/");

    if (!isImage && !isVideoFile) {
      setError("Please select a valid image or video.");
      return false;
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      setError("Image size must be less than 10 MB.");
      return false;
    }

    if (isVideoFile && file.size > MAX_VIDEO_SIZE) {
      setError("Video size must be less than 100 MB.");
      return false;
    }

    setError("");
    setMedia(file);
    return true;
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (file) validateFile(file);

    event.target.value = "";
  };

  const openFilePicker = (type) => {
    if (!fileInputRef.current) return;

    fileInputRef.current.accept =
      type === "image" ? "image/*" : "video/mp4,video/webm,video/quicktime";

    fileInputRef.current.click();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) validateFile(file);
  };

  const removeMedia = () => {
    setMedia(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    if (!media) {
      setError("Choose a photo or video before sharing.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const formData = new FormData();
      formData.append("caption", caption.trim());
      formData.append("media", media);

      const newPost = await createPost(formData);

      if (onPostCreated) {
        onPostCreated(newPost);
      }

      setCaption("");
      setMedia(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to create post. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-surface shadow-[0_8px_35px_rgba(0,0,0,0.035)]">
        {/* THOUGHT SECTION */}
        <div className="px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-primary">
              <Sparkles size={17} />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                Start with a thought
              </h2>
              <p className="text-[11px] text-gray-500">
                Add a caption to your moment.
              </p>
            </div>
          </div>

          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="What's happening in your world?"
            maxLength={2200}
            rows={2}
            className="min-h-[65px] w-full resize-y border-0 bg-transparent py-2 text-sm leading-6 text-gray-800 outline-none placeholder:text-gray-400 sm:text-base"
          />

          <div className="flex justify-end">
            <span className="text-[11px] text-gray-400">
              {caption.length} / 2200
            </span>
          </div>
        </div>

        {/* DIVIDER */}
        <div className="border-t border-gray-100" />

        {/* MEDIA SECTION */}
        <div className="px-4 py-4 sm:px-6 sm:py-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                Add your moment
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Choose a photo or video.
              </p>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-primary">
              <ImageIcon size={19} />
            </div>
          </div>

          {!media ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`relative flex min-h-[210px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-4 py-7 text-center transition sm:min-h-[240px] ${
                dragging
                  ? "border-primary bg-blue-50"
                  : "border-blue-100 bg-gradient-to-br from-blue-50/70 via-surface to-indigo-50/60"
              }`}
            >
              <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-blue-100/40 blur-3xl" />
              <div className="absolute -bottom-12 -left-12 h-32 w-32 rounded-full bg-indigo-100/40 blur-3xl" />

              <div className="relative">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-surface text-primary shadow-md shadow-blue-100/50">
                  <UploadCloud size={27} strokeWidth={1.6} />
                </div>

                <h3 className="text-sm font-semibold text-gray-900">
                  {dragging ? "Drop it here" : "Bring your moment to life"}
                </h3>

                <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-gray-500">
                  Drag and drop a file or choose something from your device.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openFilePicker("image")}
                    className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-on-primary shadow-md shadow-blue-200 transition hover:bg-blue-700"
                  >
                    <ImagePlus size={16} />
                    Choose Photo
                  </button>

                  <button
                    type="button"
                    onClick={() => openFilePicker("video")}
                    className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface px-4 py-2.5 text-xs font-semibold text-gray-700 transition hover:border-blue-200 hover:bg-blue-50"
                  >
                    <Video size={16} />
                    Choose Video
                  </button>
                </div>

                <p className="mt-3 text-[10px] text-gray-400">
                  Images up to 10 MB · Videos up to 100 MB
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-surface px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-primary">
                    {isVideo ? <Film size={17} /> : <ImageIcon size={17} />}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-800">
                      {media.name}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {(media.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeMedia}
                  disabled={loading}
                  aria-label="Remove selected media"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex min-h-[200px] items-center justify-center bg-background p-2 sm:min-h-[260px]">
                {isVideo ? (
                  <video
                    src={preview}
                    controls
                    preload="metadata"
                    playsInline
                    className="max-h-[450px] w-full rounded-lg object-contain"
                  />
                ) : (
                  <img
                    src={preview}
                    alt="Selected post preview"
                    loading="lazy"
                    className="max-h-[450px] w-full rounded-lg object-contain"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 border-t border-gray-200 bg-surface px-3 py-2.5 text-xs font-medium text-green-600">
                <CheckCircle2 size={15} />
                Media ready to share
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* ERROR */}
        {error && (
          <div className="mx-4 mb-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-600 sm:mx-6">
            {error}
          </div>
        )}

        {/* SHARE FOOTER */}
        <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              Ready to share?
            </h3>
            <p className="mt-0.5 text-xs text-gray-500">
              Your followers will be able to see your new post.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || !media}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-on-primary shadow-md shadow-blue-200/50 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Sharing...
              </>
            ) : (
              <>
                <Send size={16} />
                Share Post
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default CreatePost;
