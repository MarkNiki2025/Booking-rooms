import { Outlet } from "react-router-dom";

import { useAppData } from "@/context/AppDataContext";
import Header from "./Header";

function MainLayout() {
  const { error } = useAppData();

  return (
    <>
      <Header />

      {error && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-7xl rounded-md bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <Outlet />
    </>
  );
}

export default MainLayout;
