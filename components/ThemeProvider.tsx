
"use client";

import {
    createContext,
    useContext,
    useEffect,
    useSyncExternalStore,
    type ReactNode,
} from "react";

export type Theme = "light" | "dark";

type ThemeContextType = {
    theme: Theme;
    setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(
    undefined
);

function subscribe(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener("theme-change", callback);

    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener("theme-change", callback);
    };
}

function getTheme(): Theme {
    const saved = localStorage.getItem("theme");

    if (saved === "light" || saved === "dark") {
        return saved;
    }

    return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    const theme = useSyncExternalStore<Theme>(
        subscribe,
        getTheme,
        () => "light"
    );

    useEffect(() => {
        document.documentElement.classList.toggle(
            "dark",
            theme === "dark"
        );
    }, [theme]);

    function setTheme(newTheme: Theme) {
        localStorage.setItem("theme", newTheme);
        window.dispatchEvent(new Event("theme-change"));
    }

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error("useTheme must be used inside ThemeProvider");
    }

    return context;
}