import { PendingOpenProjectStore } from "../pending-open-project-store.js";

export interface OwnedDesktopWindow<TNavigationTarget> {
  webContentsId: number;
  isDestroyed(): boolean;
  isVisible(): boolean;
  isMinimized(): boolean;
  restore(): void;
  show(): void;
  focus(): void;
  sendNavigation(target: TNavigationTarget): void;
}

interface DesktopWindowOwnerPort<TNavigationTarget> {
  create(input: {
    initialRoute: string | null;
    restoreWindowState: boolean;
    onCreated(webContentsId: number): void;
    onClosed(webContentsId: number): void;
  }): Promise<OwnedDesktopWindow<TNavigationTarget>>;
  windows(): OwnedDesktopWindow<TNavigationTarget>[];
  focusedWindow(): OwnedDesktopWindow<TNavigationTarget> | null;
  navigationRoute(target: TNavigationTarget): string;
  deliverNavigation(webContentsId: number, target: TNavigationTarget): TNavigationTarget | null;
}

export interface DesktopWindowOwner<TNavigationTarget> {
  openPrimary(input?: {
    initialRoute?: string | null;
    pendingProjectPath?: string | null;
  }): Promise<void>;
  openAdditional(input?: { pendingProjectPath?: string | null }): Promise<void>;
<<<<<<< HEAD
  openOrFocusAgent(target: TAgentTarget): Promise<void>;
  /** A second launch of the app: a project path opens a window for it, otherwise the app comes to the front. */
  openFromRelaunch(input: { pendingProjectPath: string | null }): Promise<void>;
=======
  openOrFocusNavigation(
    target: TNavigationTarget,
    options?: { preferredWindow?: OwnedDesktopWindow<TNavigationTarget> | null },
  ): Promise<void>;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  restoreWhenActivated(): Promise<void>;
  takePendingProject(webContentsId: number): string | null;
}

export function createDesktopWindowOwner<TNavigationTarget>(
  port: DesktopWindowOwnerPort<TNavigationTarget>,
): DesktopWindowOwner<TNavigationTarget> {
  const pendingProjects = new PendingOpenProjectStore();
  let navigationWindowCreation: Promise<void> | null = null;

  const open = async (input: {
    initialRoute: string | null;
    pendingProjectPath: string | null;
    restoreWindowState: boolean;
  }): Promise<void> => {
    await port.create({
      initialRoute: input.initialRoute,
      restoreWindowState: input.restoreWindowState,
      onCreated: (webContentsId) => {
        pendingProjects.set(webContentsId, input.pendingProjectPath);
      },
      onClosed: (webContentsId) => {
        pendingProjects.delete(webContentsId);
      },
    });
  };

<<<<<<< HEAD
  const frontWindow = (): OwnedDesktopWindow<TAgentTarget> | undefined => {
    const windows = port.windows().filter((candidate) => !candidate.isDestroyed());
    return port.focusedWindow() ?? windows.find((candidate) => candidate.isVisible()) ?? windows[0];
  };

  const bringToFront = (window: OwnedDesktopWindow<TAgentTarget>): void => {
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  };

  const owner: DesktopWindowOwner<TAgentTarget> = {
=======
  const owner: DesktopWindowOwner<TNavigationTarget> = {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    openPrimary: (input = {}) =>
      open({
        initialRoute: input.initialRoute ?? null,
        pendingProjectPath: input.pendingProjectPath ?? null,
        restoreWindowState: true,
      }),
    openAdditional: (input = {}) =>
      open({
        initialRoute: null,
        pendingProjectPath: input.pendingProjectPath ?? null,
        restoreWindowState: false,
      }),
<<<<<<< HEAD
    async openOrFocusAgent(target) {
      const window = frontWindow();
=======
    async openOrFocusNavigation(target, options) {
      const preferred = options?.preferredWindow;
      const windows = port.windows();
      const window =
        (preferred &&
        windows.some((candidate) => candidate.webContentsId === preferred.webContentsId) &&
        !preferred.isDestroyed()
          ? preferred
          : null) ??
        port.focusedWindow() ??
        windows.find((candidate) => candidate.isVisible()) ??
        windows[0];
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      if (!window || window.isDestroyed()) {
        if (!navigationWindowCreation) {
          navigationWindowCreation = owner
            .openPrimary({ initialRoute: port.navigationRoute(target) })
            .finally(() => {
              navigationWindowCreation = null;
            });
          await navigationWindowCreation;
          return;
        }
        await navigationWindowCreation;
        await owner.openOrFocusNavigation(target, options);
        return;
      }
<<<<<<< HEAD
      bringToFront(window);
      const deliverable = port.deliverAgent(window.webContentsId, target);
      if (deliverable) window.sendAgent(deliverable);
=======
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
      const deliverable = port.deliverNavigation(window.webContentsId, target);
      if (deliverable) window.sendNavigation(deliverable);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    },
    async openFromRelaunch({ pendingProjectPath }) {
      if (pendingProjectPath) {
        await owner.openAdditional({ pendingProjectPath });
        return;
      }
      const window = frontWindow();
      if (window && !window.isDestroyed()) {
        bringToFront(window);
        return;
      }
      await owner.openPrimary();
    },
    async restoreWhenActivated() {
      if (port.windows().length === 0) await owner.openPrimary();
    },
    takePendingProject: (webContentsId) => pendingProjects.take(webContentsId),
  };
  return owner;
}
