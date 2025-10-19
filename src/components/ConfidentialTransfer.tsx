"use client";

import { useState, useEffect } from 'react';
import { Wallet, Contract, JsonRpcProvider } from 'ethers';

interface TransferResult {
  success: boolean;
  ciphertexts?: any;
  amount?: string;
  contractAddress?: string;
  userAddress?: string;
  transactionHash?: string;
  error?: string;
}

export function ConfidentialTransfer() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TransferResult | null>(null);
  const [transferAmount, setTransferAmount] = useState('1000000');
  const [recipientAddress, setRecipientAddress] = useState('0x2191433264B3E4F50439b3822323EC14448B192c');
  const [sdkLoaded, setSdkLoaded] = useState(false);

  // Dynamic import for browser-only code
  useEffect(() => {
    const loadSDK = async () => {
      try {
        // Define global for the SDK if it doesn't exist
        if (typeof window !== 'undefined' && !window.global) {
          window.global = window;
        }
        
        const { createInstance, SepoliaConfig } = await import('@zama-fhe/relayer-sdk/web');
        setSdkLoaded(true);
      } catch (error) {
        console.error('Failed to load Zama SDK:', error);
      }
    };

    loadSDK();
  }, []);

  const confidentialTransfer = async () => {
    if (!sdkLoaded) {
      setResult({
        success: false,
        error: 'SDK not loaded yet. Please try again.'
      });
      return;
    }

    try {
      setIsLoading(true);
      setResult(null);

      // Dynamic import inside the function to ensure it's client-side
      const { createInstance, SepoliaConfig } = await import('@zama-fhe/relayer-sdk/web');

      // Note: In a real app, you'd get this from the connected wallet
      const privateKeyFrom = process.env.NEXT_PUBLIC_PRIVATE_KEY_FROM;
      if (!privateKeyFrom) {
        throw new Error('Private key not found in environment variables');
      }

      const rpcUrlSepolia = 'https://1rpc.io/sepolia';
      const provider = new JsonRpcProvider(rpcUrlSepolia);
      const wallet = new Wallet(privateKeyFrom, provider);
      const erc7984Abi = ["function confidentialTransfer(address to, bytes32 encryptedAmount, bytes calldata inputProof) external"];
      const erc7984address = '0x5a3F7a5eAa4e6910e3835Bc900173e4BcA37e560';
      const erc7984Contract = new Contract(erc7984address, erc7984Abi, wallet);

      // Initialize the FHE instance
      const instance = await createInstance(SepoliaConfig);
      const contractAddress = '0x5a3F7a5eAa4e6910e3835Bc900173e4BcA37e560';

      console.log('Creating encrypted input buffer...');

      // Create a buffer for values to encrypt and register to the fhevm
      const buffer = instance.createEncryptedInput(
        contractAddress, // Contract address allowed to interact with the ciphertexts
        recipientAddress // User address allowed to import ciphertexts
      );

      // Convert transfer amount to BigInt
      const amount = BigInt(transferAmount);

      // Add the transfer amount as encrypted value
      buffer.add64(amount);

      console.log('Encrypting transfer amount...');

      // Encrypt the values and upload ciphertexts using the relayer
      const ciphertexts = await buffer.encrypt();

      const confidentialTransferTx = await erc7984Contract.confidentialTransfer(
        recipientAddress,
        ciphertexts.handles[0],
        ciphertexts.inputProof
      );

      console.log('Secret transfer initiated successfully!');
      console.log('Transaction Hash:', confidentialTransferTx.hash);

      setResult({
        success: true,
        ciphertexts,
        amount: amount.toString(),
        contractAddress,
        userAddress: recipientAddress,
        transactionHash: confidentialTransferTx.hash
      });

    } catch (error) {
      console.error('Error during secret transfer:', error);
      setResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="confidential-transfer">
      <h2>Confidential Transfer</h2>
      
      {!sdkLoaded && (
        <div className="loading-sdk">
          <p>Loading Zama SDK...</p>
        </div>
      )}
      
      <div className="transfer-form">
        <div className="form-group">
          <label htmlFor="amount">Transfer Amount:</label>
          <input
            id="amount"
            type="text"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            placeholder="1000000"
            disabled={isLoading || !sdkLoaded}
          />
        </div>

        <div className="form-group">
          <label htmlFor="recipient">Recipient Address:</label>
          <input
            id="recipient"
            type="text"
            value={recipientAddress}
            onChange={(e) => setRecipientAddress(e.target.value)}
            placeholder="0x2191433264B3E4F50439b3822323EC14448B192c"
            disabled={isLoading || !sdkLoaded}
          />
        </div>

        <button 
          onClick={confidentialTransfer}
          disabled={isLoading || !sdkLoaded}
          className="transfer-button"
        >
          {isLoading ? 'Processing...' : !sdkLoaded ? 'Loading SDK...' : 'Execute Confidential Transfer'}
        </button>
      </div>

      {result && (
        <div className={`result ${result.success ? 'success' : 'error'}`}>
          {result.success ? (
            <div>
              <h3>✅ Transfer Completed Successfully</h3>
              <p><strong>Amount:</strong> {result.amount}</p>
              <p><strong>Recipient:</strong> {result.userAddress}</p>
              <p><strong>Contract:</strong> {result.contractAddress}</p>
              <p><strong>Transaction Hash:</strong> {result.transactionHash}</p>
            </div>
          ) : (
            <div>
              <h3>❌ Transfer Failed</h3>
              <p><strong>Error:</strong> {result.error}</p>
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        .confidential-transfer {
          max-width: 600px;
          margin: 20px auto;
          padding: 20px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: #f9f9f9;
        }

        .loading-sdk {
          text-align: center;
          color: #666;
          margin: 10px 0;
        }

        .transfer-form {
          margin: 20px 0;
        }

        .form-group {
          margin-bottom: 15px;
        }

        .form-group label {
          display: block;
          margin-bottom: 5px;
          font-weight: bold;
        }

        .form-group input {
          width: 100%;
          padding: 8px 12px;
          border: 1px solid #ccc;
          border-radius: 4px;
          font-size: 14px;
        }

        .transfer-button {
          background: #007bff;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 16px;
          width: 100%;
        }

        .transfer-button:hover:not(:disabled) {
          background: #0056b3;
        }

        .transfer-button:disabled {
          background: #6c757d;
          cursor: not-allowed;
        }

        .result {
          margin-top: 20px;
          padding: 15px;
          border-radius: 4px;
        }

        .result.success {
          background: #d4edda;
          border: 1px solid #c3e6cb;
          color: #155724;
        }

        .result.error {
          background: #f8d7da;
          border: 1px solid #f5c6cb;
          color: #721c24;
        }

        .result h3 {
          margin: 0 0 10px 0;
        }

        .result p {
          margin: 5px 0;
          word-break: break-all;
        }
      `}</style>
    </div>
  );
}