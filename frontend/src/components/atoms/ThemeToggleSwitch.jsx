import React from "react";
import { Button, Switch, Tooltip } from "antd";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { useKortexTheme } from "@/theme/ThemeContext";

export function ThemeToggleSwitch({ compact = false, placement = "top" }) {
  const { isDark, toggleTheme } = useKortexTheme();
  const title = isDark ? "Switch to Light Theme" : "Switch to Dark Theme";

  if (compact) {
    return (
      <Tooltip title={title} placement={placement}>
        <Button
          type="text"
          onClick={toggleTheme}
          icon={isDark ? <SunOutlined /> : <MoonOutlined />}
          aria-label="Toggle dark and light theme"
          className="kortex-rail-btn"
        />
      </Tooltip>
    );
  }

  return (
    <Tooltip title={title} placement={placement}>
      <Switch
        checked={isDark}
        onChange={toggleTheme}
        checkedChildren={<MoonOutlined />}
        unCheckedChildren={<SunOutlined />}
        aria-label="Toggle dark and light theme"
      />
    </Tooltip>
  );
}
