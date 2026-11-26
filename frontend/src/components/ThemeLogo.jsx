import { useTheme } from "../context/ThemeContext";
import logoBlack from "../assets/baateon_logo_black.png";
import logoWhite from "../assets/baateon_logo_white.png";

// Black logo on the light theme, white logo on the dark theme.
const ThemeLogo = ({ className = "h-8 w-auto", alt = "Baatein" }) => {
  const { theme } = useTheme();

  return (
    <img
      src={theme === "dark" ? logoWhite : logoBlack}
      alt={alt}
      className={`object-contain ${className}`}
    />
  );
};

export default ThemeLogo;
