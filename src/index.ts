import { Probot } from "probot";

export default (app: Probot) => {
// Log installation for debugging
  app.log.info('Org Label Creator App started');

  // Trigger on app installation (or re-installation) for the organization
  app.on('installation', async (context) => {
    const installation = context.payload.installation;
    const org = installation.account.login; // e.g., 'my-organization'
    context.log.info(`Installation detected for org: ${org}`);

    try {
      // Paginate through all repositories in the org
      const iterator = context.octokit.paginate.iterator(
        context.octokit.rest.repos.listForOrg,
        { org }
      );

      for await (const response of iterator) {
        const repos = response.data;
        context.log.info(`Processing ${repos.length} repos in batch for ${org}`);

        for (const repo of repos) {
          const repoFullName = `${repo.owner.login}/${repo.name}`;
          context.log.info(`Checking repo: ${repoFullName}`);

          // Dynamic label name based on repo name
          const labelName = repo.name; // e.g., 'my-app' – customize with prefix: `Repo: ${repo.name}`

          // Check if label already exists
          const { data: existingLabels } = await context.octokit.rest.issues.listLabelsForRepo({
            owner: repo.owner.login,
            repo: repo.name,
          });

          const existingLabel = existingLabels.find((label: { name?: string }) => label.name === labelName);

          if (!existingLabel) {
            // Create the label
            await context.octokit.rest.issues.createLabel({
              owner: repo.owner.login,
              repo: repo.name,
              name: labelName,
              color: '0366d6', // GitHub's default blue (customize: e.g., 'd73a4a' for red)
              description: `Label for issues/PRs related to the ${labelName} repository in this org project`, // Dynamic description
            });
            context.log.info(`Created label '${labelName}' in ${repoFullName}`);
          } else {
            context.log.info(`Label '${labelName}' already exists in ${repoFullName}`);
          }
        }
      }

      context.log.info(`Dynamic label creation completed for org: ${org}`);
    } catch (error) {
      context.log.error({ err: error }, `Error processing org ${org}`);
    }
  });
};
