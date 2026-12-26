// FULCRA(pairing): the device key functions that a client app needs, without a direct relay dependency.
export {
  deriveDeviceCredential,
  exportPublicKey,
  exportSecretKey,
  generateKeyPair,
  importPublicKey,
  importSecretKey,
  type KeyPair,
} from "@getpaseo/relay/existing-devices";
