/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'google-blue': '#1a73e8',
        'google-surface-1': '#1e1f20',
        'google-surface-2': '#282a2d',
        'todoist-red': '#dc4c3e',
        'todoist-red-hover': '#c53727',
        'todoist-p1': '#dc4c3e',
        'todoist-p2': '#eb8909',
        'todoist-p3': '#246fe0',
        'todoist-p4': '#808080',
        'todoist-dark-bg': '#1f1f1f',
        'todoist-dark-sidebar': '#282828',
        'todoist-dark-hover': '#363636',
        'todoist-dark-border': '#333333',
      },
    },
  },
  plugins: [],
}
