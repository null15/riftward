// Multi-stage attribute-aware mesh simplifier powered by zeux/meshoptimizer (meshopt_simplifyWithUpdate).
// Preserves full smooth silhouette, normals, and UVs on high-visibility regions (hands, fingers,
// wrists, bracers, elbows, collar / face, eyes, lips, hairpin) while hitting exact WebGL triangle budgets.
//
// Binary input format:
//   uint32 nV, uint32 nI (3 * nF)
//   float32[3*nV] positions
//   float32[3*nV] normals
//   float32[2*nV] uvs
//   uint32[nI]    indices
//
// Binary output format:
//   uint32 oV, uint32 oI
//   float32[3*oV] positions
//   float32[3*oV] normals
//   float32[2*oV] uvs
//   uint32[oI]    indices

#include "meshoptimizer.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

struct Attr5 {
    float nx, ny, nz, u, v;
};

static size_t compact_mesh(
    std::vector<float>& pos,
    std::vector<Attr5>& attr,
    std::vector<uint32_t>& idx
) {
    size_t nV = pos.size() / 3;
    std::vector<uint32_t> remap(nV);
    size_t unique_v = meshopt_optimizeVertexFetchRemap(remap.data(), idx.data(), idx.size(), nV);
    meshopt_remapIndexBuffer(idx.data(), idx.data(), idx.size(), remap.data());
    std::vector<float> npos(unique_v * 3);
    std::vector<Attr5> nattr(unique_v);
    meshopt_remapVertexBuffer(npos.data(), pos.data(), nV, sizeof(float) * 3, remap.data());
    meshopt_remapVertexBuffer(nattr.data(), attr.data(), nV, sizeof(Attr5), remap.data());
    pos.swap(npos);
    attr.swap(nattr);
    return unique_v;
}

int main(int argc, char** argv) {
    if (argc < 5) {
        std::cerr << "Usage: meshopt_simplify <in.bin> <out.bin> <mode:body|head> <target_tris>\n";
        return 1;
    }
    const char* in_path = argv[1];
    const char* out_path = argv[2];
    std::string mode = argv[3];
    size_t target_tris = (size_t)std::strtoull(argv[4], nullptr, 10);

    std::ifstream ifs(in_path, std::ios::binary);
    if (!ifs) { std::cerr << "Cannot open " << in_path << "\n"; return 1; }
    uint32_t nV = 0, nI = 0;
    ifs.read((char*)&nV, 4);
    ifs.read((char*)&nI, 4);
    std::vector<float> pos((size_t)nV * 3);
    std::vector<float> nrm((size_t)nV * 3);
    std::vector<float> uvs((size_t)nV * 2);
    std::vector<uint32_t> idx(nI);
    ifs.read((char*)pos.data(), (std::streamsize)pos.size() * 4);
    ifs.read((char*)nrm.data(), (std::streamsize)nrm.size() * 4);
    ifs.read((char*)uvs.data(), (std::streamsize)uvs.size() * 4);
    ifs.read((char*)idx.data(), (std::streamsize)idx.size() * 4);
    ifs.close();

    std::vector<Attr5> attr(nV);
    for (uint32_t i = 0; i < nV; ++i) {
        attr[i] = {nrm[3*i], nrm[3*i+1], nrm[3*i+2], uvs[2*i], uvs[2*i+1]};
    }
    nrm.clear(); nrm.shrink_to_fit();
    uvs.clear(); uvs.shrink_to_fit();

    // Measure glTF Y-up bounding box (Tripo outputs Y=up, Z=left-right span, X=front-back)
    float xmin = 1e9f, xmax = -1e9f, ymin = 1e9f, ymax = -1e9f, zmin = 1e9f, zmax = -1e9f;
    for (uint32_t i = 0; i < nV; ++i) {
        xmin = std::min(xmin, pos[3*i]);   xmax = std::max(xmax, pos[3*i]);
        ymin = std::min(ymin, pos[3*i+1]); ymax = std::max(ymax, pos[3*i+1]);
        zmin = std::min(zmin, pos[3*i+2]); zmax = std::max(zmax, pos[3*i+2]);
    }
    float xspan = xmax - xmin, yspan = ymax - ymin, zspan = zmax - zmin;
    int arm_axis = (zspan >= xspan) ? 2 : 0; // 2=Z, 0=X
    float arm_half = 0.5f * std::max(xspan, zspan);
    float arm_mid = 0.5f * ((arm_axis == 2) ? (zmin + zmax) : (xmin + xmax));

    std::cout << "  meshopt input: " << nV << "v / " << (nI / 3) << "f, mode=" << mode
              << ", arm_axis=" << (arm_axis == 2 ? "Z" : "X") << " half=" << arm_half << "\n";

    // Attribute weights: strong normal preservation (smooth shading & round limbs) + UV seam fidelity
    const float attr_weights[5] = {0.5f, 0.5f, 0.5f, 1.5f, 1.5f};
    const unsigned int opts = meshopt_SimplifyRegularize;

    auto run_stage = [&](const char* label, size_t stage_tris, float max_err,
                         auto flag_fn) {
        size_t curV = pos.size() / 3;
        std::vector<uint8_t> vlock(curV, 0);
        size_t n_lock = 0, n_prio = 0;
        for (size_t i = 0; i < curV; ++i) {
            uint8_t f = flag_fn(pos[3*i], pos[3*i+1], pos[3*i+2]);
            vlock[i] = f;
            if (f & meshopt_SimplifyVertex_Lock) n_lock++;
            if (f & meshopt_SimplifyVertex_Priority) n_prio++;
        }
        float rerr = 0.0f;
        size_t new_nI = meshopt_simplifyWithUpdate(
            idx.data(), idx.size(),
            pos.data(), curV, sizeof(float) * 3,
            &attr[0].nx, sizeof(Attr5),
            attr_weights, 5,
            vlock.data(),
            stage_tris * 3,
            max_err,
            opts,
            &rerr
        );
        idx.resize(new_nI);
        size_t uv = compact_mesh(pos, attr, idx);
        std::cout << "  [" << label << "] -> " << uv << "v / " << (idx.size() / 3)
                  << "f (locked=" << n_lock << ", prio=" << n_prio << ", err=" << rerr << ")\n";
    };

    if (mode == "body") {
        // Stage 1: 4.92M -> 140k globally with Priority on hands, wrists, bracers, elbows,
        // front chest embroidery/armor/bow sash, and neck collar.
        run_stage("body_s1_140k", 140000, 0.02f, [&](float x, float y, float z) -> uint8_t {
            float h = std::fabs(((arm_axis == 2) ? z : x) - arm_mid);
            float yn = (y - ymin) / yspan;
            if ((h > 0.56f * arm_half && yn > 0.40f) || yn > 0.88f) return meshopt_SimplifyVertex_Priority;
            return 0;
        });

        // Stage 2: 140k -> 54k, LOCKING hands & fingers (h > 0.81*arm_half) so fingers stay at 140k smoothness,
        // while keeping forearms/elbows, red bow sash, chest embroidery, shoulder armor, tights/knees & collar Priority!
        run_stage("body_s2_54k", 54000, 0.03f, [&](float x, float y, float z) -> uint8_t {
            float h = std::fabs(((arm_axis == 2) ? z : x) - arm_mid);
            float yn = (y - ymin) / yspan;
            float fwd = (arm_axis == 2) ? x : z; // +X is front in raw Tripo
            if (h > 0.81f * arm_half && yn > 0.40f) return meshopt_SimplifyVertex_Lock;
            if ((h > 0.48f * arm_half && yn > 0.45f) || yn > 0.88f) return meshopt_SimplifyVertex_Priority;
            // Smooth round tights/knees & boot cuff rims (eliminates faceted leg silhouettes!)
            if (yn > 0.22f && yn < 0.45f) return meshopt_SimplifyVertex_Priority;
            // Front red bow sash, chest lapel & samurai shoulder armor
            if (fwd > 0.0f && yn > 0.44f && yn < 0.88f) return meshopt_SimplifyVertex_Priority;
            return 0;
        });

        // Stage 3: 54k -> target_tris (~23.2k), LOCKING hands+wrists+bracers+bare elbows (h > 0.62*arm_half)
        // AND keeping Priority on tights/knees, front bow sash, gold embroidery, shoulder armor, hakama hem & collar!
        run_stage("body_s3_final", target_tris, 0.06f, [&](float x, float y, float z) -> uint8_t {
            float h = std::fabs(((arm_axis == 2) ? z : x) - arm_mid);
            float yn = (y - ymin) / yspan;
            float fwd = (arm_axis == 2) ? x : z;
            if (h > 0.62f * arm_half && yn > 0.42f) return meshopt_SimplifyVertex_Lock;
            if ((h > 0.38f * arm_half && yn > 0.55f) || yn > 0.86f) return meshopt_SimplifyVertex_Priority;
            if (yn > 0.24f && yn < 0.44f) return meshopt_SimplifyVertex_Priority;
            if (fwd > 0.01f && yn > 0.42f && yn < 0.86f) return meshopt_SimplifyVertex_Priority;
            return 0;
        });
    } else {
        // Head mode: preserve ultra-crisp eyes, nose, lips, front bangs, red braided tie, and silver bell hairpin!
        float xmid = 0.5f * (xmin + xmax);
        run_stage("head_s1_65k", 65000, 0.02f, [&](float x, float y, float z) -> uint8_t {
            float yn = (y - ymin) / yspan;
            if ((x > xmid && yn > 0.25f && yn < 0.72f) || yn > 0.72f) return meshopt_SimplifyVertex_Priority;
            return 0;
        });
        run_stage("head_s2_final", target_tris, 0.05f, [&](float x, float y, float z) -> uint8_t {
            float yn = (y - ymin) / yspan;
            // Eyes/face core + upper hairpin & braided tie
            if (x > xmid + 0.04f * xspan && yn > 0.28f && yn < 0.66f && std::fabs(z - 0.5f*(zmin+zmax)) < 0.30f * zspan)
                return meshopt_SimplifyVertex_Priority;
            if (yn > 0.72f)
                return meshopt_SimplifyVertex_Priority;
            return 0;
        });
    }

    uint32_t oV = (uint32_t)(pos.size() / 3);
    uint32_t oI = (uint32_t)idx.size();
    std::vector<float> onrm((size_t)oV * 3);
    std::vector<float> ouvs((size_t)oV * 2);
    for (uint32_t i = 0; i < oV; ++i) {
        float lx = attr[i].nx, ly = attr[i].ny, lz = attr[i].nz;
        float len = std::sqrt(lx*lx + ly*ly + lz*lz);
        if (len > 1e-6f) { lx /= len; ly /= len; lz /= len; }
        onrm[3*i] = lx; onrm[3*i+1] = ly; onrm[3*i+2] = lz;
        ouvs[2*i] = attr[i].u; ouvs[2*i+1] = attr[i].v;
    }

    std::ofstream ofs(out_path, std::ios::binary);
    ofs.write((char*)&oV, 4);
    ofs.write((char*)&oI, 4);
    ofs.write((char*)pos.data(), (std::streamsize)pos.size() * 4);
    ofs.write((char*)onrm.data(), (std::streamsize)onrm.size() * 4);
    ofs.write((char*)ouvs.data(), (std::streamsize)ouvs.size() * 4);
    ofs.write((char*)idx.data(), (std::streamsize)idx.size() * 4);
    return 0;
}
