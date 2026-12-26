const FILES_10M = [
  {
    "status": "Loading Charities",
    "baseFile": "/browse/tsv_chunks/charities_chunk_",
    "tsvFilePrefix": "charities_chunk_",
    "type": "charities",
    "chunkCount": 11
  },
  {
    "status": "Loading Grants",
    "baseFile": "/browse/tsv_chunks/grants_final_chunk_",
    "tsvFilePrefix": "grants_final_chunk_",
    "type": "grants",
    "chunkCount": 66,
    "grantType": "regular"
  }
];

export const DATA_FILES = {
  dbVersion: "2026-12-26T04:37:27Z",
  defaultBand: "10M",
  bands: [
    {
      id: "10M",
      label: "$10M",
      threshold: 10000000,
      nodes: 106885,
      grants: 659223,
      dollars: 2660114365744,
      edges: 630306,
      zipBytes: 15192766,
      files: FILES_10M,
    },
    {
      id: "1M",
      label: "$1M",
      threshold: 1000000,
      nodes: 369467,
      grants: 1704820,
      dollars: 2574763247168,
      edges: 1626382,
      zipBytes: 61434237,
      files: [
        {
          status: "Loading Charities ($1M)",
          baseFile: "https://www.grumpytechbro.com/browse/tsv_chunks/1m/charities_chunk_",
          tsvFilePrefix: "charities_chunk_",
          type: "charities",
          chunkCount: 38,
        },
        {
          status: "Loading Grants ($1M)",
          baseFile: "https://www.grumpytechbro.com/browse/tsv_chunks/1m/grants_final_chunk_",
          tsvFilePrefix: "grants_final_chunk_",
          type: "grants",
          chunkCount: 190,
          grantType: "regular",
        },
      ],
    },
    {
      id: "all",
      label: "All",
      threshold: 1,
      nodes: 2740678,
      grants: 6009722,
      dollars: 2858572339296,
      edges: 6009722,
      zipBytes: 1159604877,
      fetchBytes: 1569792,
      load: "adj",
      adj: {
        shardCount: 1024,
        baseFile: "https://www.grumpytechbro.com/browse/tsv_chunks/adj/shard_",
        hubBaseFile: "https://www.grumpytechbro.com/browse/tsv_chunks/adj/",
      },
      files: [],
    },
  ],
  files: FILES_10M,
};

/** IndexedDB is stale when generated is not true or dbVersion moved. */
export function idbDataIsCurrent(
  storedVersion,
  storedGenerated,
  dbVersion = DATA_FILES.dbVersion,
) {
  return storedGenerated === true && storedVersion === dbVersion;
}
