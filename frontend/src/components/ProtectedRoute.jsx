import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ThemeLogo from "./ThemeLogo";

const ProtectedRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background">
        <ThemeLogo className="h-12 w-auto animate-pulse" />

        <p className="mt-4 text-sm font-medium tracking-wide text-gray-500">
          Loading Baatein...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
