import agentgateway from "@/assets/brands/agentgateway.svg";
import apprise from "@/assets/brands/apprise.png";
import argo from "@/assets/brands/argo.svg";
import batfish from "@/assets/brands/batfish.png";
import certManager from "@/assets/brands/cert-manager.svg";
import containerlab from "@/assets/brands/containerlab.svg";
import dynamo from "@/assets/brands/dynamo.svg";
import gnmic from "@/assets/brands/gnmic.svg";
import headlamp from "@/assets/brands/headlamp.svg";
import jumpserver from "@/assets/brands/jumpserver.png";
import kagent from "@/assets/brands/kagent.svg";
import kea from "@/assets/brands/kea.png";
import keycloak from "@/assets/brands/keycloak.svg";
import langfuse from "@/assets/brands/langfuse.svg";
import loki from "@/assets/brands/loki.svg";
import mooncake from "@/assets/brands/mooncake.png";
import netbox from "@/assets/brands/netbox.svg";
import oauth2Proxy from "@/assets/brands/oauth2-proxy.svg";
import phoenix from "@/assets/brands/phoenix.svg";
import postgrest from "@/assets/brands/postgrest.ico";
import prometheus from "@/assets/brands/prometheus.svg";
import redpanda from "@/assets/brands/redpanda.svg";
import seaweedfs from "@/assets/brands/seaweedfs.svg";
import sglang from "@/assets/brands/sglang.png";
import telegraf from "@/assets/brands/telegraf.png";
import tempo from "@/assets/brands/tempo.png";
import valkey from "@/assets/brands/valkey.png";
import vllm from "@/assets/brands/vllm.png";
import zammad from "@/assets/brands/zammad.svg";

export type AssetIcon = {
  asset: { src: string; lightBackground?: boolean };
};

export const BRAND_ICONS: Record<string, AssetIcon> = {
  agentgateway: { asset: { src: agentgateway } },
  apprise: { asset: { src: apprise, lightBackground: true } },
  argo: { asset: { src: argo } },
  argocd: { asset: { src: argo } },
  batfish: { asset: { src: batfish } },
  "cert-manager": { asset: { src: certManager } },
  containerlab: { asset: { src: containerlab, lightBackground: true } },
  dynamo: { asset: { src: dynamo } },
  gnmic: { asset: { src: gnmic, lightBackground: true } },
  headlamp: { asset: { src: headlamp, lightBackground: true } },
  jumpserver: { asset: { src: jumpserver } },
  kagent: { asset: { src: kagent } },
  kea: { asset: { src: kea, lightBackground: true } },
  keycloak: { asset: { src: keycloak } },
  langfuse: { asset: { src: langfuse } },
  loki: { asset: { src: loki } },
  mooncake: { asset: { src: mooncake, lightBackground: true } },
  netbox: { asset: { src: netbox } },
  "oauth2-proxy": { asset: { src: oauth2Proxy } },
  phoenix: { asset: { src: phoenix } },
  postgrest: { asset: { src: postgrest, lightBackground: true } },
  prometheus: { asset: { src: prometheus } },
  redpanda: { asset: { src: redpanda } },
  seaweedfs: { asset: { src: seaweedfs } },
  sglang: { asset: { src: sglang } },
  telegraf: { asset: { src: telegraf } },
  tempo: { asset: { src: tempo } },
  valkey: { asset: { src: valkey } },
  vllm: { asset: { src: vllm } },
  zammad: { asset: { src: zammad } },
};
