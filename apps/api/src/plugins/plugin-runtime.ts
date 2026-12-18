import type {
  AdminUiExtension,
  ApiHooks,
  JobHandler,
  MediaHooks,
  PluginSurfaceRegistry,
  ResourceLifecycleHooks,
  RegisteredPaymentProvider,
  SeoHooks
} from "@openadminjs/plugin-sdk";
import { validatePluginRoutes } from "./plugin-dispatch";

type SurfaceEntry<T> = {
  source: string;
  value: T;
};

class PluginRuntimeBus {
  private readonly paymentProviders = new Map<string, SurfaceEntry<RegisteredPaymentProvider>>();
  private readonly resourceHooks = new Map<string, SurfaceEntry<ResourceLifecycleHooks>[]>();
  private readonly apiHooks: SurfaceEntry<ApiHooks>[] = [];
  private readonly mediaHooks: SurfaceEntry<MediaHooks>[] = [];
  private readonly seoHooks: SurfaceEntry<SeoHooks>[] = [];
  private readonly jobs: SurfaceEntry<JobHandler>[] = [];
  private readonly jobRuntimeLimits = new Map<string, number>();
  private readonly adminUi: SurfaceEntry<AdminUiExtension>[] = [];

  register(source: string, surface: PluginSurfaceRegistry, resourceName?: string): void {
    validatePluginRoutes([...(this.getPluginRoutes(source)), ...(surface.api?.routes ?? [])]);
    const jobNames = new Set(this.jobs.filter(job => job.source === source).map(job => job.value.name));
    for (const job of surface.jobs ?? []) {
      if (!/^[a-z][a-z0-9_-]{0,63}$/.test(job.name) || typeof job.handler !== "function" ||
          (job.permission !== undefined && !/^[a-z][a-z0-9_.-]{1,127}$/.test(job.permission)) || jobNames.has(job.name)) throw Error("Invalid or duplicate plugin job");
      jobNames.add(job.name);
    }
    const uiIds = new Set(this.adminUi.map(entry => entry.value.id));
    for (const extension of surface.adminUi ?? []) {
      if (!["menu", "page", "widget", "action"].includes(extension.kind) || !/^[a-z][a-z0-9-]{0,63}$/.test(extension.id) ||
          typeof extension.title !== "string" || !extension.title.trim() || extension.title.length > 120 ||
          (extension.permission !== undefined && !/^[a-z][a-z0-9_.-]{1,127}$/.test(extension.permission)) || uiIds.has(extension.id)) throw Error("Invalid or duplicate admin extension");
      uiIds.add(extension.id);
    }
    for (const provider of surface.paymentProviders ?? []) {
      if (!provider || typeof provider.name !== "string" || !/^[a-z][a-z0-9-]{1,39}$/.test(provider.name) || ["stripe", "mock"].includes(provider.name) ||
          typeof provider.signatureHeader !== "string" || !/^[a-z0-9-]{1,64}$/.test(provider.signatureHeader) || typeof provider.createCheckout !== "function" ||
          typeof provider.verifyWebhook !== "function" || typeof provider.refund !== "function" || this.paymentProviders.has(provider.name)) {
        throw new Error("Invalid or duplicate payment provider");
      }
      this.paymentProviders.set(provider.name, { source, value: provider });
    }
    if (surface.resource && resourceName) {
      const chain = this.resourceHooks.get(resourceName) ?? [];
      chain.push({ source, value: surface.resource });
      this.resourceHooks.set(resourceName, chain);
    }
    if (surface.api) this.apiHooks.push({ source, value: surface.api });
    if (surface.media) this.mediaHooks.push({ source, value: surface.media });
    if (surface.seo) this.seoHooks.push({ source, value: surface.seo });
    if (surface.jobs) {
      for (const handler of surface.jobs) this.jobs.push({ source, value: handler });
    }
    if (surface.adminUi) {
      for (const extension of surface.adminUi) this.adminUi.push({ source, value: extension });
    }
  }

  removeBySource(source: string): void {
    this.jobRuntimeLimits.delete(source);
    for (const [name, entry] of this.paymentProviders) if (entry.source === source) this.paymentProviders.delete(name);
    for (const [name, entries] of this.resourceHooks.entries()) {
      const filtered = entries.filter((entry) => entry.source !== source);
      if (filtered.length === 0) this.resourceHooks.delete(name);
      else this.resourceHooks.set(name, filtered);
    }
    this.removeInPlace(this.apiHooks, source);
    this.removeInPlace(this.mediaHooks, source);
    this.removeInPlace(this.seoHooks, source);
    this.removeInPlace(this.jobs, source);
    this.removeInPlace(this.adminUi, source);
  }

  getPaymentProvider(name: string): RegisteredPaymentProvider | undefined { return this.paymentProviders.get(name)?.value; }

  setJobRuntimeLimit(source: string, milliseconds?: number) {
    if (milliseconds !== undefined) this.jobRuntimeLimits.set(source, milliseconds);
  }
  getJobRuntimeLimit(source: string) { return this.jobRuntimeLimits.get(source); }

  getResourceHookChain(resourceName: string): ResourceLifecycleHooks[] {
    return (this.resourceHooks.get(resourceName) ?? []).map((entry) => entry.value);
  }

  getApiHooks(): ApiHooks[] {
    return this.apiHooks.map((item) => item.value);
  }
  getPluginRoutes(source: string) {
    return this.apiHooks.filter(entry => entry.source === source).flatMap(entry => entry.value.routes ?? []);
  }

  getMediaHooks(): MediaHooks[] {
    return this.mediaHooks.map((item) => item.value);
  }

  getSeoHooks(): SeoHooks[] {
    return this.seoHooks.map((item) => item.value);
  }

  getJobs(): JobHandler[] {
    return this.jobs.map((item) => item.value);
  }
  getPluginJob(source: string, name: string): JobHandler | undefined {
    return this.jobs.find(entry => entry.source === source && entry.value.name === name)?.value;
  }

  getAdminUiExtensions(): AdminUiExtension[] {
    return this.adminUi.map((item) => item.value);
  }
  getPluginUiEntries() { return this.adminUi.map(entry => ({ ...entry.value, plugin: entry.source })); }

  private removeInPlace<T>(list: SurfaceEntry<T>[], source: string): void {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i]?.source === source) list.splice(i, 1);
    }
  }
}

export const pluginRuntime = new PluginRuntimeBus();
